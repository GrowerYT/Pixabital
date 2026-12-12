import React, { useMemo, useState } from 'react';
import {
  DEFAULT_DATASET_VALUE_CONFIG,
  resolveDatasetLevelRequirement,
  sanitizeDatasetCurve,
  sanitizeDatasetValueConfig,
  type BuiltinDatasetKey,
  type DatasetProgressionCurve,
  type DatasetValueConfig,
  type GameConfig,
} from '../game/config.ts';
import { CROP_SPECS, getItemDef } from '../game/catalog.ts';
import { isOpeningFrameTickLocked, openingFrameTick } from '../game/openingFrameTick.ts';
import { formatHudNumber } from '../game/format.ts';

import type { DeviceOrientation } from '../game/orientation.ts';
import { WindowCloseButton } from './WindowCloseButton.tsx';
import {
  AdminCenteredOverlayModal,
  useViewportMetrics,
} from './admin/AdminOverlayPrimitives.tsx';
import { resolveAdminInternalLayout } from './admin/adminWorkspaceLayout.ts';

export interface AdminDatasetPanelProps {
  config: GameConfig;
  onUpdateDraftDatasets: (nextDatasets: DatasetValueConfig) => void;
  onSaveConfig: (nextConfig: GameConfig) => void;
  onBackToHub: () => void;
  orientation?: DeviceOrientation;
  embedded?: boolean;
  onClose?: () => void;
}

const BUILTIN_KEYS: BuiltinDatasetKey[] = [
  'playerMainXp',
  'cropMastery',
  'farmablockMastery',
  'worldCoreXp',
];

const DATASET_THEMES: Record<
  string,
  { badge: string; accentBorder: string; headerBg: string; pillBg: string; pillText: string }
> = {
  playerMainXp: {
    badge: 'PLAYER LEVEL',
    accentBorder: 'border-[#38bdf8]/65',
    headerBg: 'from-[#0a2544]/90 to-[#081a33]/90',
    pillBg: 'bg-[#0284c7]',
    pillText: 'text-[#7dd3fc]',
  },
  cropMastery: {
    badge: 'AGRICULTURE',
    accentBorder: 'border-[#34d399]/65',
    headerBg: 'from-[#052e16]/80 to-[#071f17]/90',
    pillBg: 'bg-[#059669]',
    pillText: 'text-[#6ee7b7]',
  },
  farmablockMastery: {
    badge: 'FARMABLOCKS',
    accentBorder: 'border-[#f5b942]/65',
    headerBg: 'from-[#3b2506]/75 to-[#211507]/90',
    pillBg: 'bg-[#d97706]',
    pillText: 'text-[#fde68a]',
  },
  worldCoreXp: {
    badge: 'WORLDCORE',
    accentBorder: 'border-[#a78bfa]/65',
    headerBg: 'from-[#22143d]/85 to-[#150d29]/90',
    pillBg: 'bg-[#7c3aed]',
    pillText: 'text-[#c4b5fd]',
  },
};

export const AdminDatasetPanel: React.FC<AdminDatasetPanelProps> = ({
  config,
  onUpdateDraftDatasets,
  onSaveConfig,
  onBackToHub,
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
  const isPortrait = orientation === 'portrait';
  const datasets = useMemo(
    () => sanitizeDatasetValueConfig(config.datasets ?? DEFAULT_DATASET_VALUE_CONFIG),
    [config.datasets]
  );

  const [previewDatasetId, setPreviewDatasetId] = useState<string>('playerMainXp');
  const [selectedDatasetId, setSelectedDatasetId] = useState<string | null>(null);
  const [editorDirty, setEditorDirty] = useState<boolean>(false);
  const [editorSubStep, setEditorSubStep] = useState<'parameters' | 'table'>('parameters');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Range modifier state inside a selected dataset menu
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(10);
  const [rangeDelta, setRangeDelta] = useState<number>(25);
  const [levelSearch, setLevelSearch] = useState<string>('');

  // New custom dataset modal state
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [newCustomLabel, setNewCustomLabel] = useState('');
  const [newCustomUnit, setNewCustomUnit] = useState('XP');
  const [newCustomDesc, setNewCustomDesc] = useState('');
  const [newCustomBase, setNewCustomBase] = useState(50);
  const [newCustomStep, setNewCustomStep] = useState(25);
  const [newCustomMaxLevel, setNewCustomMaxLevel] = useState(50);

  const customFormDirty = Boolean(
    newCustomLabel.trim() ||
      newCustomDesc.trim() ||
      newCustomUnit.trim() !== 'XP' ||
      newCustomBase !== 50 ||
      newCustomStep !== 25 ||
      newCustomMaxLevel !== 50
  );

  const flashBanner = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const allCurves = useMemo(() => {
    return [
      datasets.playerMainXp,
      datasets.cropMastery,
      datasets.farmablockMastery,
      datasets.worldCoreXp,
      ...datasets.customDatasets,
    ];
  }, [datasets]);

  const activeCurve = useMemo(() => {
    if (!selectedDatasetId) return null;
    return allCurves.find((c) => c.id === selectedDatasetId) ?? null;
  }, [allCurves, selectedDatasetId]);

  const previewCurve = useMemo(() => {
    return allCurves.find((c) => c.id === previewDatasetId) ?? allCurves[0];
  }, [allCurves, previewDatasetId]);

  const commitDatasets = (next: DatasetValueConfig, autoSave = false, bannerMsg?: string) => {
    const clean = sanitizeDatasetValueConfig(next);
    onUpdateDraftDatasets(clean);
    if (autoSave) {
      onSaveConfig({
        ...config,
        datasets: clean,
      });
      setEditorDirty(false);
    } else {
      setEditorDirty(true);
    }
    if (bannerMsg) {
      flashBanner(bannerMsg);
    }
  };

  const updateCurve = (
    datasetId: string,
    updater: (prev: DatasetProgressionCurve) => DatasetProgressionCurve,
    autoSave = false,
    bannerMsg?: string
  ) => {
    if (
      datasetId === 'playerMainXp' ||
      datasetId === 'cropMastery' ||
      datasetId === 'farmablockMastery' ||
      datasetId === 'worldCoreXp'
    ) {
      const updated = sanitizeDatasetCurve(
        updater(datasets[datasetId]),
        DEFAULT_DATASET_VALUE_CONFIG[datasetId]
      );
      commitDatasets(
        {
          ...datasets,
          [datasetId]: updated,
        },
        autoSave,
        bannerMsg
      );
      return;
    }

    const nextCustom = datasets.customDatasets.map((c) =>
      c.id === datasetId ? sanitizeDatasetCurve(updater(c), c) : c
    );
    commitDatasets(
      {
        ...datasets,
        customDatasets: nextCustom,
      },
      autoSave,
      bannerMsg
    );
  };

  const handleResetSingleDataset = (datasetId: string) => {
    if (isOpeningFrameTickLocked()) return;
    openingFrameTick();
    if (
      datasetId === 'playerMainXp' ||
      datasetId === 'cropMastery' ||
      datasetId === 'farmablockMastery' ||
      datasetId === 'worldCoreXp'
    ) {
      const fallback = JSON.parse(
        JSON.stringify(DEFAULT_DATASET_VALUE_CONFIG[datasetId])
      ) as DatasetProgressionCurve;
      commitDatasets(
        {
          ...datasets,
          [datasetId]: fallback,
        },
        true,
        `Reset ${fallback.label} to default progression values.`
      );
    } else {
      updateCurve(
        datasetId,
        (prev) => ({
          ...prev,
          baseAmount: 50,
          levelStepAmount: 25,
          growthFactor: 1,
          levelOverrides: {},
        }),
        true,
        'Reset custom dataset progression curve.'
      );
    }
  };

  const handleCreateCustomDataset = (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpeningFrameTickLocked()) return;
    const trimmed = newCustomLabel.trim();
    if (!trimmed) return;
    openingFrameTick();
    const slug =
      'custom_' +
      trimmed
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 28) +
      '_' +
      (datasets.customDatasets.length + 1);

    const created: DatasetProgressionCurve = sanitizeDatasetCurve(
      {
        id: slug,
        label: trimmed,
        unitLabel: newCustomUnit.trim() || 'XP',
        description:
          newCustomDesc.trim() ||
          `Custom progression dataset for ${trimmed} level advancement requirements.`,
        baseAmount: newCustomBase,
        levelStepAmount: newCustomStep,
        growthFactor: 1,
        maxLevel: newCustomMaxLevel,
        levelOverrides: {},
      },
      {
        id: slug,
        label: trimmed,
        unitLabel: 'XP',
        description: 'Custom progression dataset.',
        baseAmount: 50,
        levelStepAmount: 25,
        growthFactor: 1,
        maxLevel: 50,
        levelOverrides: {},
      }
    );

    const next: DatasetValueConfig = {
      ...datasets,
      customDatasets: [...datasets.customDatasets, created],
    };
    commitDatasets(next, true, `Added dataset "${created.label}"!`);
    setNewCustomLabel('');
    setNewCustomDesc('');
    setNewCustomUnit('XP');
    setNewCustomBase(50);
    setNewCustomStep(25);
    setNewCustomMaxLevel(50);
    setShowAddCustom(false);
    setPreviewDatasetId(created.id);
    setSelectedDatasetId(created.id);
    setEditorDirty(false);
    setEditorSubStep('parameters');
  };

  const handleDeleteCustomDataset = (datasetId: string) => {
    if (isOpeningFrameTickLocked()) return;
    openingFrameTick();
    const next: DatasetValueConfig = {
      ...datasets,
      customDatasets: datasets.customDatasets.filter((c) => c.id !== datasetId),
    };
    commitDatasets(next, true, 'Removed custom dataset.');
    if (selectedDatasetId === datasetId) {
      setSelectedDatasetId(null);
    }
  };

  const openCurveEditor = (curve: DatasetProgressionCurve) => {
    if (isOpeningFrameTickLocked()) return;
    openingFrameTick();
    setPreviewDatasetId(curve.id);
    setSelectedDatasetId(curve.id);
    setEditorDirty(false);
    setEditorSubStep('parameters');
    setRangeStart(1);
    setRangeEnd(Math.min(10, curve.maxLevel));
  };

  const closeCurveEditor = () => {
    setSelectedDatasetId(null);
    setEditorDirty(false);
  };

  const resetCustomForm = () => {
    setNewCustomLabel('');
    setNewCustomDesc('');
    setNewCustomUnit('XP');
    setNewCustomBase(50);
    setNewCustomStep(25);
    setNewCustomMaxLevel(50);
  };

  const activeTheme = activeCurve
    ? DATASET_THEMES[activeCurve.id] ?? {
        badge: 'CUSTOM DATASET',
        accentBorder: 'border-[#2dd4bf]/65',
        headerBg: 'from-[#062d2c]/85 to-[#061d21]/90',
        pillBg: 'bg-[#0d9488]',
        pillText: 'text-[#5eead4]',
      }
    : null;

  // Build level-by-level table rows for the active modal curve
  const levelRows = useMemo(() => {
    if (!activeCurve) return [];
    const rows: Array<{
      level: number;
      requiredAmount: number;
      formulaAmount: number;
      isOverridden: boolean;
      cumulativeBefore: number;
      cumulativeAfter: number;
    }> = [];
    let cumulative = 0;
    for (let lvl = 1; lvl <= activeCurve.maxLevel; lvl++) {
      const formulaAmount = Math.max(
        1,
        Math.round(
          (activeCurve.baseAmount + (lvl - 1) * activeCurve.levelStepAmount) *
            activeCurve.growthFactor
        )
      );
      const overrideVal = activeCurve.levelOverrides?.[lvl];
      const isOverridden =
        typeof overrideVal === 'number' && Number.isFinite(overrideVal) && overrideVal >= 1;
      const requiredAmount = isOverridden ? Math.round(overrideVal) : formulaAmount;
      const cumulativeBefore = cumulative;
      cumulative += requiredAmount;
      rows.push({
        level: lvl,
        requiredAmount,
        formulaAmount,
        isOverridden,
        cumulativeBefore,
        cumulativeAfter: cumulative,
      });
    }
    if (!levelSearch.trim()) return rows;
    const q = Number(levelSearch.trim());
    if (Number.isFinite(q) && q >= 1) {
      return rows.filter((r) => r.level === q || String(r.level).includes(levelSearch.trim()));
    }
    return rows;
  }, [activeCurve, levelSearch]);

  const applyBulkRangeDelta = (mode: 'add' | 'set' | 'clear') => {
    if (!activeCurve || isOpeningFrameTickLocked()) return;
    openingFrameTick();
    const lo = Math.max(1, Math.min(activeCurve.maxLevel, Math.min(rangeStart, rangeEnd)));
    const hi = Math.max(lo, Math.min(activeCurve.maxLevel, Math.max(rangeStart, rangeEnd)));
    updateCurve(
      activeCurve.id,
      (prev) => {
        const nextOverrides = { ...(prev.levelOverrides ?? {}) };
        for (let lvl = lo; lvl <= hi; lvl++) {
          if (mode === 'clear') {
            delete nextOverrides[lvl];
          } else if (mode === 'set') {
            nextOverrides[lvl] = Math.max(1, Math.round(rangeDelta));
          } else {
            const currentReq = resolveDatasetLevelRequirement(prev, lvl);
            nextOverrides[lvl] = Math.max(1, Math.round(currentReq + rangeDelta));
          }
        }
        return {
          ...prev,
          levelOverrides: nextOverrides,
        };
      },
      false,
      mode === 'clear'
        ? `Cleared custom overrides for Lv.${lo}–Lv.${hi}.`
        : mode === 'set'
          ? `Set Lv.${lo}–Lv.${hi} requirement to ${formatHudNumber(Math.max(1, Math.round(rangeDelta)))} ${activeCurve.unitLabel}.`
          : `Adjusted Lv.${lo}–Lv.${hi} requirements by ${rangeDelta >= 0 ? '+' : ''}${formatHudNumber(rangeDelta)} ${activeCurve.unitLabel}.`
    );
  };

  const previewTheme = DATASET_THEMES[previewCurve.id] ?? {
    badge: 'CUSTOM DATASET',
    accentBorder: 'border-[#2dd4bf]/65',
    headerBg: 'from-[#062d2c]/85 to-[#061d21]/90',
    pillBg: 'bg-[#0d9488]',
    pillText: 'text-[#5eead4]',
  };
  const previewIsBuiltin = BUILTIN_KEYS.includes(previewCurve.id as BuiltinDatasetKey);
  const previewOverrideCount = Object.keys(previewCurve.levelOverrides ?? {}).length;

  return (
    <div
      data-testid="admin-dataset-hub"
      data-orientation={orientation}
      data-layout-mode={internalLayout.mode}
      className="flex flex-col h-full w-full bg-[#091326] text-[#ecf6ff] select-none overflow-hidden rounded-b-[8px]"
    >
      {/* Top Bar */}
      <div className="px-3 py-2 bg-[#101f3d]/90 border-b border-[#2c537e] flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          {!embedded && (
            <button
              type="button"
              data-testid="dataset-back-to-admin-hub"
              onClick={() => {
                if (isOpeningFrameTickLocked()) return;
                openingFrameTick();
                onBackToHub();
              }}
              className="px-2 py-0.5 rounded-[5px] text-[10px] font-bold uppercase tracking-wider bg-[#0b1b36] text-[#7dd3fc] border border-[#36628f] hover:border-[#38bdf8] hover:text-[#ecf6ff] cursor-pointer whitespace-nowrap"
            >
              ← Tools Hub
            </button>
          )}
          <span className="text-xs font-bold uppercase tracking-wider text-[#ecf6ff] truncate">
            DataSet Value Panel · Progression Navigator
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="dataset-toggle-add-custom"
            onClick={() => {
              if (isOpeningFrameTickLocked()) return;
              openingFrameTick();
              setShowAddCustom(true);
            }}
            className="min-h-[30px] px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#0284c7] text-white border border-[#7dd3fc]/70 hover:bg-[#0369a1] cursor-pointer whitespace-nowrap"
          >
            + Add Dataset
          </button>
          <button
            type="button"
            data-testid="dataset-save-all-btn"
            onClick={() => {
              if (isOpeningFrameTickLocked()) return;
              openingFrameTick();
              onSaveConfig({
                ...config,
                datasets,
              });
              setEditorDirty(false);
              flashBanner('Saved all DataSet progression curves to live server!');
            }}
            className="min-h-[30px] px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#059669] text-white border border-[#6ee7b7]/65 hover:bg-[#047857] cursor-pointer whitespace-nowrap"
          >
            Save All
          </button>
          <button
            type="button"
            onClick={() => {
              if (isOpeningFrameTickLocked()) return;
              openingFrameTick();
              const fresh = JSON.parse(
                JSON.stringify(DEFAULT_DATASET_VALUE_CONFIG)
              ) as DatasetValueConfig;
              commitDatasets(fresh, true, 'Reset all progression datasets to factory defaults.');
            }}
            className="min-h-[30px] px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase bg-[#450a0a]/80 text-[#fecaca] border border-[#f87171]/60 hover:bg-[#7f1d1d] cursor-pointer whitespace-nowrap"
          >
            Reset
          </button>
          {!embedded && onClose && (
            <WindowCloseButton
              size="sm"
              testId="dataset-close-btn"
              ariaLabel="Close Dataset Panel"
              onClick={onClose}
            />
          )}
        </div>
      </div>

      {statusBanner && (
        <div className="px-3 py-1.5 bg-[#052e16]/90 border-b border-[#34d399]/60 text-[#6ee7b7] text-[11px] font-bold flex items-center justify-between shrink-0">
          <span>✓ {statusBanner}</span>
        </div>
      )}

      {/* LANDSCAPE MASTER-DETAIL SPLIT vs PORTRAIT FOCUSED CURVE STACK */}
      {useMasterDetail ? (
        <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
          {/* Left Master List of Progression Curves */}
          <aside className="w-[280px] lg:w-[310px] shrink-0 border-r border-[#2c537e] bg-[#0b172e]/90 p-2.5 overflow-y-auto flex flex-col gap-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#96b7d8] px-0.5">
              Stored Progression Curves ({allCurves.length})
            </div>
            {allCurves.map((curve) => {
              const theme = DATASET_THEMES[curve.id] ?? {
                badge: 'CUSTOM',
                accentBorder: 'border-[#2dd4bf]/65',
                headerBg: 'from-[#062d2c]/85 to-[#061d21]/90',
                pillBg: 'bg-[#0d9488]',
                pillText: 'text-[#5eead4]',
              };
              const isSelected = previewCurve.id === curve.id;
              const ovCount = Object.keys(curve.levelOverrides ?? {}).length;
              return (
                <div
                  key={curve.id}
                  data-testid={`dataset-card-${curve.id}`}
                  onClick={() => setPreviewDatasetId(curve.id)}
                  className={`rounded-[8px] border p-2.5 flex flex-col gap-1.5 cursor-pointer transition-colors ${
                    isSelected
                      ? `bg-[#152d54] ${theme.accentBorder} shadow-[0_0_0_1px_rgba(56,189,248,0.35)]`
                      : 'bg-[#0e1c36]/80 border-[#24446b] hover:border-[#38bdf8]/55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded-[4px] ${theme.pillBg} text-white text-[8px] font-bold uppercase tracking-wider`}
                    >
                      {theme.badge}
                    </span>
                    <span className="text-[9px] font-mono-num text-[#96b7d8]">
                      Max Lv.{curve.maxLevel} · {ovCount} ovr
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#ecf6ff] truncate">{curve.label}</div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[10px] font-mono-num text-[#7dd3fc]">
                      Base {formatHudNumber(curve.baseAmount)} · +{formatHudNumber(curve.levelStepAmount)}
                    </span>
                    <button
                      type="button"
                      data-testid={`open-dataset-menu-${curve.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openCurveEditor(curve);
                      }}
                      className={`px-2 py-0.5 rounded-[5px] ${theme.pillBg} hover:brightness-110 text-white text-[9px] font-bold uppercase cursor-pointer`}
                    >
                      Edit →
                    </button>
                  </div>
                </div>
              );
            })}
          </aside>

          {/* Right Live Curve Summary & Level Preview Pane */}
          <div className="flex-1 min-w-0 overflow-y-auto p-3.5 flex flex-col gap-3">
            <div
              className={`rounded-[10px] border ${previewTheme.accentBorder} bg-gradient-to-br ${previewTheme.headerBg} p-4 flex flex-col gap-3`}
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`px-2 py-0.5 rounded-[4px] ${previewTheme.pillBg} text-white text-[9px] font-bold uppercase tracking-wider`}
                    >
                      {previewTheme.badge}
                    </span>
                    <span className="text-[10px] font-mono-num text-[#cbdcf0]">
                      Unit: {previewCurve.unitLabel} · Max Lv.{previewCurve.maxLevel}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#ecf6ff]">{previewCurve.label}</h3>
                  <p className="text-xs text-[#cbdcf0] mt-0.5 leading-relaxed">
                    {previewCurve.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openCurveEditor(previewCurve)}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-[7px] ${previewTheme.pillBg} hover:brightness-110 text-white text-xs font-bold uppercase tracking-wider cursor-pointer`}
                  >
                    Open Curve Editor →
                  </button>
                  {!previewIsBuiltin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomDataset(previewCurve.id)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-[7px] bg-[#450a0a]/85 text-[#fecaca] border border-[#f87171]/65 text-[10px] font-bold uppercase cursor-pointer hover:bg-[#7f1d1d]"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-xs">
                <div className="bg-[#060d1b]/85 rounded-[6px] px-2.5 py-2 border border-[#2c537e]/75">
                  <span className="block text-[9px] text-[#96b7d8] uppercase">Base (Lv.1)</span>
                  <span className="font-mono-num font-bold text-[#ecf6ff]">
                    {formatHudNumber(previewCurve.baseAmount)} {previewCurve.unitLabel}
                  </span>
                </div>
                <div className="bg-[#060d1b]/85 rounded-[6px] px-2.5 py-2 border border-[#2c537e]/75">
                  <span className="block text-[9px] text-[#96b7d8] uppercase">Per-Level Step</span>
                  <span className="font-mono-num font-bold text-[#ecf6ff]">
                    +{formatHudNumber(previewCurve.levelStepAmount)} {previewCurve.unitLabel}
                  </span>
                </div>
                <div className="bg-[#060d1b]/85 rounded-[6px] px-2.5 py-2 border border-[#2c537e]/75">
                  <span className="block text-[9px] text-[#96b7d8] uppercase">Curve Scale</span>
                  <span className="font-mono-num font-bold text-[#ecf6ff]">
                    {previewCurve.growthFactor.toFixed(2)}×
                  </span>
                </div>
                <div className="bg-[#060d1b]/85 rounded-[6px] px-2.5 py-2 border border-[#2c537e]/75">
                  <span className="block text-[9px] text-[#96b7d8] uppercase">Overrides</span>
                  <span className="font-mono-num font-bold text-[#fde68a]">
                    {previewOverrideCount} levels
                  </span>
                </div>
              </div>
            </div>

            {/* Live Level Milestone Preview */}
            <div className="rounded-[9px] bg-[#0e1c36]/90 border border-[#2c537e] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#ecf6ff]">
                  Level Advancement Snapshot (Lv.1 – Lv.{Math.min(12, previewCurve.maxLevel)})
                </span>
                <span className="text-[10px] font-mono-num text-[#7dd3fc]">
                  Required(Lv) = (Base + (Lv - 1) × Step) × Scale
                </span>
              </div>
              <div className="grid grid-cols-3 lg:grid-cols-4 gap-2">
                {Array.from(
                  { length: Math.min(12, previewCurve.maxLevel) },
                  (_, idx) => idx + 1
                ).map((lvl) => {
                  const req = resolveDatasetLevelRequirement(previewCurve, lvl);
                  const hasOvr = typeof previewCurve.levelOverrides?.[lvl] === 'number';
                  return (
                    <div
                      key={`snap-${lvl}`}
                      className={`px-2.5 py-1.5 rounded-[6px] border flex items-center justify-between text-[11px] ${
                        hasOvr
                          ? 'bg-[#3b2506]/65 border-[#f5b942]/65 text-[#fde68a]'
                          : 'bg-[#071122] border-[#24446b] text-[#ecf6ff]'
                      }`}
                    >
                      <span className="font-mono-num text-[#96b7d8]">Lv.{lvl}→{lvl + 1}</span>
                      <span className="font-mono-num font-bold">{formatHudNumber(req)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2.5">
          {allCurves.map((curve) => {
            const theme = DATASET_THEMES[curve.id] ?? {
              badge: 'CUSTOM DATASET',
              accentBorder: 'border-[#2dd4bf]/65',
              headerBg: 'from-[#062d2c]/85 to-[#061d21]/90',
              pillBg: 'bg-[#0d9488]',
              pillText: 'text-[#5eead4]',
            };
            const overrideCount = Object.keys(curve.levelOverrides ?? {}).length;
            const lv1Req = resolveDatasetLevelRequirement(curve, 1);
            const lv5Req = resolveDatasetLevelRequirement(curve, 5);
            const lv10Req = resolveDatasetLevelRequirement(curve, 10);
            const isBuiltin = BUILTIN_KEYS.includes(curve.id as BuiltinDatasetKey);

            return (
              <div
                key={curve.id}
                data-testid={`dataset-card-${curve.id}`}
                className={`shrink-0 rounded-[10px] border ${theme.accentBorder} bg-[#0e1c36]/92 p-3 flex flex-col gap-2`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-[4px] ${theme.pillBg} text-white text-[9px] font-bold uppercase tracking-wider`}
                  >
                    {theme.badge}
                  </span>
                  <span className="text-[10px] font-mono-num font-bold text-[#96b7d8]">
                    Max Lv.{curve.maxLevel} · {overrideCount} Overrides
                  </span>
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#ecf6ff]">{curve.label}</h4>
                  <p className="text-[11px] text-[#96b7d8] leading-snug mt-0.5">
                    {curve.description}
                  </p>
                </div>
                <div
                  className={`rounded-[7px] bg-gradient-to-r ${theme.headerBg} p-2 border border-[#2c537e]/75 flex items-center justify-between text-[10px] font-mono-num text-[#cbdcf0]`}
                >
                  <span>L1→2: {formatHudNumber(lv1Req)}</span>
                  <span>·</span>
                  <span>L5→6: {formatHudNumber(lv5Req)}</span>
                  <span>·</span>
                  <span>L10→11: {formatHudNumber(lv10Req)}</span>
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    data-testid={`open-dataset-menu-${curve.id}`}
                    onClick={() => openCurveEditor(curve)}
                    className={`flex-1 min-h-[38px] py-1.5 px-3 rounded-[6px] ${theme.pillBg} hover:brightness-110 text-white font-bold text-[11px] uppercase tracking-wider cursor-pointer`}
                  >
                    Open {curve.label} Menu →
                  </button>
                  {!isBuiltin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomDataset(curve.id)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-[6px] bg-[#450a0a]/85 text-[#fecaca] border border-[#f87171]/65 text-[10px] font-bold uppercase cursor-pointer hover:bg-[#7f1d1d]"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SUB-EDITOR 1: ADD CUSTOM DATASET (Portaled Centered Overlay Modal in BOTH Orientations) */}
      <AdminCenteredOverlayModal
        open={showAddCustom}
        orientation={orientation}
        size="compact"
        dirty={customFormDirty}
        title="Add Custom Progression Dataset"
        subtitle="Creates a live stored XP/progression curve"
        testId="dataset-add-custom-modal"
        onClose={() => {
          resetCustomForm();
          setShowAddCustom(false);
        }}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetCustomForm();
                setShowAddCustom(false);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-[6px] text-xs font-bold uppercase bg-[#132548] text-[#cbdcf0] border border-[#2c537e] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="dataset-add-custom-form-el"
              data-testid="dataset-create-custom-submit"
              className="min-h-[36px] px-3.5 py-1.5 rounded-[6px] text-xs font-bold uppercase bg-[#059669] text-white border border-[#6ee7b7]/65 hover:bg-[#047857] cursor-pointer"
            >
              Create &amp; Open Editor
            </button>
          </div>
        }
      >
        <form
          id="dataset-add-custom-form-el"
          onSubmit={handleCreateCustomDataset}
          data-testid="dataset-add-custom-form"
          className="p-3.5 overflow-y-auto flex flex-col gap-3"
        >
          <div className={`grid gap-2.5 ${isPortrait ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <label className="flex flex-col gap-1 text-[11px] font-bold text-[#cbdcf0]">
              <span>Dataset Name</span>
              <input
                type="text"
                required
                maxLength={40}
                placeholder="e.g. Fishing Mastery XP"
                value={newCustomLabel}
                onChange={(e) => setNewCustomLabel(e.target.value)}
                className="hud-input px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-bold text-[#cbdcf0]">
              <span>Unit Label</span>
              <input
                type="text"
                maxLength={16}
                placeholder="e.g. Fish XP"
                value={newCustomUnit}
                onChange={(e) => setNewCustomUnit(e.target.value)}
                className="hud-input px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-bold text-[#cbdcf0]">
              <span>Lv.1 → Lv.2 Base Amount</span>
              <input
                type="number"
                min={1}
                max={1000000}
                value={newCustomBase}
                onChange={(e) => setNewCustomBase(Number(e.target.value) || 50)}
                className="hud-input px-2.5 py-1.5 text-xs font-mono-num"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-bold text-[#cbdcf0]">
              <span>Level-to-Level Step (+Amt)</span>
              <input
                type="number"
                min={0}
                max={500000}
                value={newCustomStep}
                onChange={(e) => setNewCustomStep(Number(e.target.value) || 0)}
                className="hud-input px-2.5 py-1.5 text-xs font-mono-num"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-bold text-[#cbdcf0]">
              <span>Max Level Cap</span>
              <input
                type="number"
                min={5}
                max={500}
                value={newCustomMaxLevel}
                onChange={(e) => setNewCustomMaxLevel(Number(e.target.value) || 50)}
                className="hud-input px-2.5 py-1.5 text-xs font-mono-num"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-bold text-[#cbdcf0]">
              <span>Description</span>
              <input
                type="text"
                maxLength={140}
                placeholder="Progression description..."
                value={newCustomDesc}
                onChange={(e) => setNewCustomDesc(e.target.value)}
                className="hud-input px-2.5 py-1.5 text-xs"
              />
            </label>
          </div>
        </form>
      </AdminCenteredOverlayModal>

      {/* SUB-EDITOR 2: DATASET CURVE EDITOR (Portaled Centered Overlay Modal in BOTH Orientations) */}
      <AdminCenteredOverlayModal
        open={Boolean(activeCurve)}
        orientation={orientation}
        size="wide"
        dirty={editorDirty}
        title={activeCurve?.label ?? 'Dataset Editor'}
        subtitle={
          activeCurve
            ? `${activeTheme?.badge ?? 'DATASET'} · Unit: ${activeCurve.unitLabel} · Max Lv.${activeCurve.maxLevel}`
            : undefined
        }
        backLabel="Dataset Menu"
        backTestId="dataset-back-to-selector"
        onBack={closeCurveEditor}
        onClose={closeCurveEditor}
        closeTestId="dataset-editor-close-btn"
        testId={activeCurve ? `dataset-editor-${activeCurve.id}` : 'dataset-editor-modal'}
        footer={
          activeCurve ? (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                data-testid="dataset-editor-reset-btn"
                onClick={() => handleResetSingleDataset(activeCurve.id)}
                className="min-h-[36px] px-3 py-1.5 rounded-[6px] text-xs font-bold uppercase bg-[#450a0a]/80 text-[#fecaca] border border-[#f87171]/60 hover:bg-[#7f1d1d] cursor-pointer whitespace-nowrap"
              >
                Reset Curve
              </button>
              <button
                type="button"
                data-testid="dataset-editor-save-btn"
                onClick={() => {
                  if (isOpeningFrameTickLocked()) return;
                  openingFrameTick();
                  onSaveConfig({
                    ...config,
                    datasets,
                  });
                  setEditorDirty(false);
                  flashBanner(`Saved ${activeCurve.label} progression requirements!`);
                }}
                className="min-h-[36px] px-4 py-1.5 rounded-[6px] text-xs font-bold uppercase tracking-wider bg-[#059669] text-white border border-[#6ee7b7]/65 hover:bg-[#047857] cursor-pointer whitespace-nowrap"
              >
                Save &amp; Apply Live
              </button>
            </div>
          ) : undefined
        }
      >
        {activeCurve && (
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            {/* Step / View Switcher Bar */}
            <div className="px-3 py-2 bg-[#0b1830] border-b border-[#1f3b61] flex items-center justify-between gap-2 flex-wrap shrink-0">
              <div className="flex items-center gap-1.5">
                {editorSubStep === 'table' && (
                  <button
                    type="button"
                    data-testid="dataset-back-to-parameters"
                    onClick={() => setEditorSubStep('parameters')}
                    className="px-2 py-1 rounded-[5px] text-[10px] font-bold uppercase bg-[#0c3559] text-[#ecf6ff] border border-[#38bdf8] cursor-pointer whitespace-nowrap"
                  >
                    ← Parameters
                  </button>
                )}
                <button
                  type="button"
                  data-testid="dataset-step-parameters-btn"
                  onClick={() => setEditorSubStep('parameters')}
                  className={`min-h-[32px] px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase border cursor-pointer whitespace-nowrap ${
                    editorSubStep === 'parameters'
                      ? 'bg-[#0c3559] text-[#ecf6ff] border-[#38bdf8]'
                      : 'bg-[#081223] text-[#96b7d8] border-[#284a70] hover:text-[#ecf6ff]'
                  }`}
                >
                  Formula &amp; Range
                </button>
                <button
                  type="button"
                  data-testid="dataset-step-table-btn"
                  onClick={() => setEditorSubStep('table')}
                  className={`min-h-[32px] px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase border cursor-pointer whitespace-nowrap ${
                    editorSubStep === 'table'
                      ? 'bg-[#0c3559] text-[#ecf6ff] border-[#38bdf8]'
                      : 'bg-[#081223] text-[#96b7d8] border-[#284a70] hover:text-[#ecf6ff]'
                  }`}
                >
                  Level Table (1–{activeCurve.maxLevel})
                </button>
              </div>
              {statusBanner && (
                <span className="text-[10px] font-bold text-[#6ee7b7]">✓ {statusBanner}</span>
              )}
            </div>

            {/* Main Editor Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">
              {/* Show Parameters + Bulk Range + Milestones (always visible in Landscape or on Parameters tab in Portrait) */}
              {(useMasterDetail || editorSubStep === 'parameters') && (
                <>
        {/* Section 1: Core Progression Formula & Level-to-Level Step Controls */}
        <div className="bg-[#0e1c36]/92 border border-[#2c537e] rounded-[8px] p-3 flex flex-col gap-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ecf6ff]">
                1. Progression Curve &amp; Level-to-Level Formula
              </h3>
              <p className="text-[11px] text-[#96b7d8]">
                Formula:{' '}
                <span className="font-mono-num font-bold text-[#7dd3fc]">
                  Required(Lv) = (Base + (Lv - 1) × Step) × Scale
                </span>{' '}
                (unless overridden for a specific level below).
              </p>
            </div>
            <span className="text-[10px] font-mono-num font-bold text-[#7dd3fc] bg-[#0a2544] px-2 py-0.5 rounded-[5px] border border-[#38bdf8]/55">
              Unit: {activeCurve.unitLabel}
            </span>
          </div>

          <div className={`grid gap-2.5 ${isPortrait ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
            {/* Base Level 1 Amount */}
            <div className="bg-[#071122] border border-[#2c537e] rounded-[6px] p-2 flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#96b7d8] uppercase">
                Lv.1 → Lv.2 Base Amount
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updateCurve(activeCurve.id, (prev) => ({
                      ...prev,
                      baseAmount: Math.max(1, prev.baseAmount - 10),
                    }))
                  }
                  className="px-2 py-1 rounded-[4px] bg-[#0e1e38] border border-[#36628f] text-[#ecf6ff] text-[10px] font-bold cursor-pointer hover:border-[#38bdf8]"
                >
                  -10
                </button>
                <input
                  type="number"
                  data-testid="dataset-base-amount-input"
                  min={1}
                  max={1000000}
                  value={activeCurve.baseAmount}
                  onChange={(e) =>
                    updateCurve(activeCurve.id, (prev) => ({
                      ...prev,
                      baseAmount: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="hud-input w-full px-2 py-1 text-xs font-mono-num font-bold text-center"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateCurve(activeCurve.id, (prev) => ({
                      ...prev,
                      baseAmount: Math.min(1000000, prev.baseAmount + 10),
                    }))
                  }
                  className="px-2 py-1 rounded-[4px] bg-[#0e1e38] border border-[#36628f] text-[#ecf6ff] text-[10px] font-bold cursor-pointer hover:border-[#38bdf8]"
                >
                  +10
                </button>
              </div>
            </div>

            {/* Level-to-Level Increment */}
            <div className="bg-[#071122] border border-[#2c537e] rounded-[6px] p-2 flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#96b7d8] uppercase">
                Level-to-Level Step (+Amt)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updateCurve(activeCurve.id, (prev) => ({
                      ...prev,
                      levelStepAmount: Math.max(0, prev.levelStepAmount - 5),
                    }))
                  }
                  className="px-2 py-1 rounded-[4px] bg-[#0e1e38] border border-[#36628f] text-[#ecf6ff] text-[10px] font-bold cursor-pointer hover:border-[#38bdf8]"
                >
                  -5
                </button>
                <input
                  type="number"
                  data-testid="dataset-step-amount-input"
                  min={0}
                  max={500000}
                  value={activeCurve.levelStepAmount}
                  onChange={(e) =>
                    updateCurve(activeCurve.id, (prev) => ({
                      ...prev,
                      levelStepAmount: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="hud-input w-full px-2 py-1 text-xs font-mono-num font-bold text-center"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateCurve(activeCurve.id, (prev) => ({
                      ...prev,
                      levelStepAmount: Math.min(500000, prev.levelStepAmount + 5),
                    }))
                  }
                  className="px-2 py-1 rounded-[4px] bg-[#0e1e38] border border-[#36628f] text-[#ecf6ff] text-[10px] font-bold cursor-pointer hover:border-[#38bdf8]"
                >
                  +5
                </button>
              </div>
            </div>

            {/* Growth Factor Multiplier */}
            <div className="bg-[#071122] border border-[#2c537e] rounded-[6px] p-2 flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#96b7d8] uppercase">
                Range Scale Multiplier
              </span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  data-testid="dataset-growth-factor-input"
                  step={0.05}
                  min={0.1}
                  max={10}
                  value={activeCurve.growthFactor}
                  onChange={(e) =>
                    updateCurve(activeCurve.id, (prev) => ({
                      ...prev,
                      growthFactor: Math.max(0.1, Math.min(10, Number(e.target.value) || 1)),
                    }))
                  }
                  className="hud-input w-full px-2 py-1 text-xs font-mono-num font-bold text-center"
                />
              </div>
            </div>

            {/* Max Level Cap */}
            <div className="bg-[#071122] border border-[#2c537e] rounded-[6px] p-2 flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#96b7d8] uppercase">
                Max Progression Level
              </span>
              <input
                type="number"
                data-testid="dataset-max-level-input"
                min={5}
                max={500}
                value={activeCurve.maxLevel}
                onChange={(e) =>
                  updateCurve(activeCurve.id, (prev) => ({
                    ...prev,
                    maxLevel: Math.max(5, Math.min(500, Number(e.target.value) || 50)),
                  }))
                }
                className="hud-input w-full px-2 py-1 text-xs font-mono-num font-bold text-center"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Bulk Range Modification Tool */}
        <div className="bg-[#0e1c36]/92 border border-[#2c537e] rounded-[8px] p-3 flex flex-col gap-2 shrink-0">
          <span className="text-xs font-bold uppercase tracking-wider text-[#ecf6ff]">
            2. Bulk Progression Range Editor (Apply Across Level Span)
          </span>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-0.5 text-[10px] font-bold text-[#cbdcf0]">
              <span>From Level</span>
              <input
                type="number"
                min={1}
                max={activeCurve.maxLevel}
                value={rangeStart}
                onChange={(e) => setRangeStart(Number(e.target.value) || 1)}
                className="hud-input w-20 px-2 py-1 text-xs font-mono-num font-bold"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] font-bold text-[#cbdcf0]">
              <span>To Level</span>
              <input
                type="number"
                min={1}
                max={activeCurve.maxLevel}
                value={rangeEnd}
                onChange={(e) => setRangeEnd(Number(e.target.value) || activeCurve.maxLevel)}
                className="hud-input w-20 px-2 py-1 text-xs font-mono-num font-bold"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] font-bold text-[#cbdcf0]">
              <span>Amount / Delta ({activeCurve.unitLabel})</span>
              <input
                type="number"
                data-testid="dataset-range-delta-input"
                value={rangeDelta}
                onChange={(e) => setRangeDelta(Number(e.target.value) || 0)}
                className="hud-input w-28 px-2 py-1 text-xs font-mono-num font-bold"
              />
            </label>
            <button
              type="button"
              data-testid="dataset-range-add-btn"
              onClick={() => applyBulkRangeDelta('add')}
              className="px-2.5 py-1.5 rounded-[5px] bg-[#0284c7] text-white border border-[#7dd3fc]/60 text-[10px] font-bold uppercase cursor-pointer hover:bg-[#0369a1]"
            >
              Add Delta to Range
            </button>
            <button
              type="button"
              data-testid="dataset-range-set-btn"
              onClick={() => applyBulkRangeDelta('set')}
              className="px-2.5 py-1.5 rounded-[5px] bg-[#0d9488] text-white border border-[#5eead4]/60 text-[10px] font-bold uppercase cursor-pointer hover:bg-[#0f766e]"
            >
              Set Fixed Value on Range
            </button>
            <button
              type="button"
              data-testid="dataset-range-clear-btn"
              onClick={() => applyBulkRangeDelta('clear')}
              className="px-2.5 py-1.5 rounded-[5px] bg-[#081223] text-[#cbdcf0] border border-[#36628f] text-[10px] font-bold uppercase cursor-pointer hover:border-[#38bdf8]"
            >
              Restore Formula on Range
            </button>
          </div>
        </div>

        {/* Section 2B: Unlock Milestone Thresholds (for Crop Mastery & Farmablock Mastery) */}
        {activeCurve.id === 'cropMastery' && (
          <div className="bg-[#0e1c36]/92 border border-[#34d399]/60 rounded-[8px] p-3 flex flex-col gap-2 shrink-0">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6ee7b7]">
              Crop Tier Mastery Level Unlock Requirements
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {CROP_SPECS.map((crop) => {
                const seedDef = getItemDef(crop.seedId);
                const reqLvl =
                  activeCurve.unlockLevelOverrides?.[crop.seedId] ?? crop.requiredCropLevel;
                return (
                  <label
                    key={crop.seedId}
                    className="bg-[#052e16]/75 border border-[#34d399]/50 rounded-[6px] p-2 flex flex-col gap-1 text-[10px]"
                  >
                    <span className="font-bold text-[#ecfdf5] truncate">
                      T{crop.tier} · {seedDef?.name ?? `Crop #${crop.seedId}`}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-[#6ee7b7] font-semibold">Req Lv.</span>
                      <input
                        type="number"
                        min={1}
                        max={activeCurve.maxLevel}
                        value={reqLvl}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 1);
                          updateCurve('cropMastery', (prev) => ({
                            ...prev,
                            unlockLevelOverrides: {
                              ...(prev.unlockLevelOverrides ?? {}),
                              [crop.seedId]: val,
                            },
                          }));
                        }}
                        className="hud-input w-full px-1.5 py-0.5 font-mono-num font-bold text-xs"
                      />
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {activeCurve.id === 'farmablockMastery' && (
          <div className="bg-[#0e1c36]/92 border border-[#f5b942]/60 rounded-[8px] p-3 flex flex-col gap-2 shrink-0">
            <span className="text-xs font-bold uppercase tracking-wider text-[#fde68a]">
              Fuel Cell Farmablock Tier 1–5 Mastery Level Unlock Requirements
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((tier) => {
                const reqLvl = activeCurve.unlockLevelOverrides?.[tier] ?? 1;
                return (
                  <label
                    key={tier}
                    className="bg-[#3b2506]/70 border border-[#f5b942]/50 rounded-[6px] p-2 flex flex-col gap-1 text-[10px]"
                  >
                    <span className="font-bold text-[#fef3c7]">Tier {tier} Fuel Cells</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[#fde68a] font-semibold">Lv.</span>
                      <input
                        type="number"
                        min={1}
                        max={activeCurve.maxLevel}
                        value={reqLvl}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 1);
                          updateCurve('farmablockMastery', (prev) => ({
                            ...prev,
                            unlockLevelOverrides: {
                              ...(prev.unlockLevelOverrides ?? {}),
                              [tier]: val,
                            },
                          }));
                        }}
                        className="hud-input w-full px-1.5 py-0.5 font-mono-num font-bold text-xs"
                      />
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

                </>
              )}

              {/* Section 3: Interactive Level-to-Level Advancement Table */}
              {(useMasterDetail || editorSubStep === 'table') && (
                <div className="bg-[#0e1c36]/92 border border-[#2c537e] rounded-[8px] p-3 flex flex-col gap-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ecf6ff]">
                3. Level-to-Level Advancement Requirement Table (Lv.1 → Lv.{activeCurve.maxLevel})
              </h3>
              <p className="text-[11px] text-[#96b7d8]">
                Edit any individual level transition directly to set custom advancement requirements.
              </p>
            </div>
            <input
              type="text"
              placeholder="Filter level #..."
              value={levelSearch}
              onChange={(e) => setLevelSearch(e.target.value)}
              className="hud-input w-36 px-2.5 py-1 text-xs"
            />
          </div>

          <div className="max-h-72 overflow-y-auto border border-[#2c537e] rounded-[6px] divide-y divide-[#1b3556]">
            {levelRows.map((row) => (
              <div
                key={row.level}
                data-testid={`dataset-level-row-${row.level}`}
                className={`px-3 py-1.5 flex items-center justify-between gap-2 text-xs ${
                  row.isOverridden ? 'bg-[#3b2506]/65' : 'bg-[#071122] hover:bg-[#0c1d36]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-[4px] bg-[#0a2544] border border-[#38bdf8]/55 font-mono-num font-bold text-[10px] text-[#7dd3fc] shrink-0">
                    Lv.{row.level} → Lv.{row.level + 1}
                  </span>
                  {row.isOverridden ? (
                    <span className="px-1.5 py-0.5 rounded-[4px] bg-[#f5b942]/25 border border-[#f5b942]/60 text-[#fde68a] font-bold text-[9px] uppercase">
                      Custom Override (Formula: {formatHudNumber(row.formulaAmount)})
                    </span>
                  ) : (
                    <span className="text-[10px] text-[#96b7d8] font-mono-num">
                      Formula Default
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] text-[#96b7d8] font-mono-num hidden sm:inline mr-2">
                    Cumulative: {formatHudNumber(row.cumulativeAfter)} {activeCurve.unitLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateCurve(activeCurve.id, (prev) => ({
                        ...prev,
                        levelOverrides: {
                          ...(prev.levelOverrides ?? {}),
                          [row.level]: Math.max(1, row.requiredAmount - 10),
                        },
                      }))
                    }
                    className="px-1.5 py-0.5 rounded-[4px] bg-[#0e1e38] border border-[#36628f] text-[#ecf6ff] text-[10px] font-bold cursor-pointer hover:border-[#38bdf8]"
                  >
                    -10
                  </button>
                  <input
                    type="number"
                    data-testid={`dataset-level-input-${row.level}`}
                    min={1}
                    max={10000000}
                    value={row.requiredAmount}
                    onChange={(e) => {
                      const val = Math.max(1, Math.round(Number(e.target.value) || 1));
                      updateCurve(activeCurve.id, (prev) => ({
                        ...prev,
                        levelOverrides: {
                          ...(prev.levelOverrides ?? {}),
                          [row.level]: val,
                        },
                      }));
                    }}
                    className="hud-input w-24 px-2 py-0.5 font-mono-num font-bold text-xs text-center"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateCurve(activeCurve.id, (prev) => ({
                        ...prev,
                        levelOverrides: {
                          ...(prev.levelOverrides ?? {}),
                          [row.level]: Math.min(10000000, row.requiredAmount + 10),
                        },
                      }))
                    }
                    className="px-1.5 py-0.5 rounded-[4px] bg-[#0e1e38] border border-[#36628f] text-[#ecf6ff] text-[10px] font-bold cursor-pointer hover:border-[#38bdf8]"
                  >
                    +10
                  </button>
                  {row.isOverridden && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCurve(activeCurve.id, (prev) => {
                          const nextOv = { ...(prev.levelOverrides ?? {}) };
                          delete nextOv[row.level];
                          return {
                            ...prev,
                            levelOverrides: nextOv,
                          };
                        })
                      }
                      className="px-1.5 py-0.5 rounded-[4px] bg-[#450a0a]/85 text-[#fecaca] border border-[#f87171]/60 text-[9px] font-bold uppercase cursor-pointer hover:bg-[#7f1d1d]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </AdminCenteredOverlayModal>
    </div>
  );
};

export default AdminDatasetPanel;

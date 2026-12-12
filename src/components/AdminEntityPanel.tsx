import React, { useEffect, useMemo, useState } from 'react';
import type { WorldEntityDescriptor } from '../game/network.ts';
import { getItemIconUrl } from '../game/pixelArt.ts';
import type { DeviceOrientation } from '../game/orientation.ts';
import { WindowCloseButton } from './WindowCloseButton.tsx';
import { RedGemIcon } from './RedGemIcon.tsx';
import {
  ArrowLeft,
  Compass,
  Crosshair,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';

export interface WorldEntitiesSnapshot {
  worldName: string;
  worldWidth: number;
  worldHeight: number;
  adminTx: number;
  adminTy: number;
  entities: WorldEntityDescriptor[];
  notice?: string;
}

export interface AdminEntityPanelProps {
  worldName?: string;
  coords?: { tx: number; ty: number };
  entitiesSnapshot?: WorldEntitiesSnapshot | null;
  onRefreshEntities?: () => void;
  onGrantGems?: () => void;
  onClearInventory?: () => void;
  onTeleportEntity?: (opts: {
    entityKind: 'player' | 'npc';
    entityId: string;
    targetTx?: number;
    targetTy?: number;
    summon?: boolean;
  }) => void;
  orientation?: DeviceOrientation;
  embedded?: boolean;
  onBackToMenu: () => void;
  onClose?: () => void;
}

export const AdminEntityPanel: React.FC<AdminEntityPanelProps> = ({
  worldName,
  coords,
  entitiesSnapshot,
  onRefreshEntities,
  onGrantGems,
  onClearInventory,
  onTeleportEntity,
  orientation = 'landscape',
  embedded = false,
  onBackToMenu,
  onClose,
}) => {
  const isPortrait = orientation === 'portrait';
  const [kindFilter, setKindFilter] = useState<'all' | 'player' | 'npc'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [stepView, setStepView] = useState<'roster' | 'detail'>('roster');
  const [targetX, setTargetX] = useState<string>('0');
  const [targetY, setTargetY] = useState<string>('0');
  const [statusToast, setStatusToast] = useState<string | null>(null);

  useEffect(() => {
    onRefreshEntities?.();
  }, [worldName]);

  useEffect(() => {
    if (entitiesSnapshot?.notice) {
      setStatusToast(entitiesSnapshot.notice);
      const timer = window.setTimeout(() => {
        setStatusToast((prev) => (prev === entitiesSnapshot.notice ? null : prev));
      }, 3600);
      return () => window.clearTimeout(timer);
    }
  }, [entitiesSnapshot?.notice]);

  const activeWorldName = entitiesSnapshot?.worldName || worldName || 'Current World';
  const maxX = Math.max(0, (entitiesSnapshot?.worldWidth ?? 100) - 1);
  const maxY = Math.max(0, (entitiesSnapshot?.worldHeight ?? 60) - 2);
  const adminTx = coords?.tx ?? entitiesSnapshot?.adminTx ?? 0;
  const adminTy = coords?.ty ?? entitiesSnapshot?.adminTy ?? 0;

  const entities = entitiesSnapshot?.entities ?? [];

  const filteredEntities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entities
      .filter((e) => {
        if (kindFilter !== 'all' && e.kind !== kindFilter) return false;
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          e.entityId.toLowerCase().includes(q) ||
          `${e.tx},${e.ty}`.includes(q)
        );
      })
      .sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'player' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [entities, kindFilter, searchQuery]);

  const selectedEntity = useMemo(
    () => entities.find((e) => e.entityId === selectedEntityId) ?? null,
    [entities, selectedEntityId]
  );

  const handleSelectEntity = (entity: WorldEntityDescriptor) => {
    setSelectedEntityId(entity.entityId);
    setTargetX(String(entity.tx));
    setTargetY(String(entity.ty));
    setStepView('detail');
  };

  const handleTeleportSelected = () => {
    if (!selectedEntity) return;
    const tx = Math.max(0, Math.min(maxX, Math.floor(Number(targetX) || 0)));
    const ty = Math.max(0, Math.min(maxY, Math.floor(Number(targetY) || 0)));
    onTeleportEntity?.({
      entityKind: selectedEntity.kind,
      entityId: selectedEntity.entityId,
      targetTx: tx,
      targetTy: ty,
      summon: false,
    });
  };

  const handleSummonEntity = (entity: WorldEntityDescriptor) => {
    setSelectedEntityId(entity.entityId);
    setTargetX(String(adminTx));
    setTargetY(String(adminTy));
    onTeleportEntity?.({
      entityKind: entity.kind,
      entityId: entity.entityId,
      targetTx: adminTx,
      targetTy: adminTy,
      summon: true,
    });
  };

  const playerCount = entities.filter((e) => e.kind === 'player').length;
  const npcCount = entities.filter((e) => e.kind === 'npc').length;

  return (
    <div
      data-testid="admin-entity-panel"
      data-orientation={orientation}
      className="flex flex-col h-full w-full bg-[#091326] text-[#ecf6ff] select-none overflow-hidden rounded-b-[8px]"
    >
      {/* Top Header Bar */}
      <div className="px-3 py-2 bg-[#101f3d]/90 border-b border-[#2c537e] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          {stepView === 'detail' && selectedEntity ? (
            <button
              type="button"
              data-testid="admin-entity-back-to-roster"
              onClick={() => setStepView('roster')}
              className="px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#0c3559] text-[#ecf6ff] border border-[#38bdf8] hover:bg-[#0e4472] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <ArrowLeft size={11} />
              Back to Entity Roster
            </button>
          ) : !embedded ? (
            <button
              type="button"
              data-testid="admin-entities-back-to-menu"
              onClick={onBackToMenu}
              className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#0b1b36] text-[#7dd3fc] border border-[#36628f] hover:border-[#38bdf8] hover:text-[#ecf6ff] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <ArrowLeft size={11} />
              Tools Menu
            </button>
          ) : null}
          <Users size={15} className="text-[#38bdf8]" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#ecf6ff]">
            {stepView === 'detail' && selectedEntity
              ? `Teleport · ${selectedEntity.name}`
              : 'Entity Management'}
          </span>
          <span className="px-1.5 py-0.5 rounded-[5px] text-[10px] font-mono font-bold bg-[#060d1b] text-[#7dd3fc] border border-[#2c537e]">
            {activeWorldName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onGrantGems && (
            <button
              type="button"
              data-testid="admin-entity-grant-gems-btn"
              onClick={() => {
                onGrantGems();
                setStatusToast('Granted +500 Gems');
              }}
              className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase bg-[#132548] text-[#fde68a] border border-[#f5b942]/45 hover:bg-[#1a3360] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>+500</span>
              <RedGemIcon className="w-3 h-3 shrink-0" />
            </button>
          )}
          {onClearInventory && (
            <button
              type="button"
              data-testid="admin-clear-inventory-btn"
              onClick={() => {
                onClearInventory();
                setStatusToast('Cleared inventory (retained Fist & Wrench)');
              }}
              className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase bg-[#f87171]/14 text-[#fca5a5] border border-[#f87171]/45 hover:bg-[#f87171]/25 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Trash2 size={10} />
              <span>Clear Inv</span>
            </button>
          )}
          <span
            data-testid="admin-entity-self-coords"
            className="px-2 py-1 rounded-[6px] text-[10px] font-mono font-bold bg-[#052e16]/85 text-[#6ee7b7] border border-[#34d399]/60 inline-flex items-center gap-1 whitespace-nowrap"
            title="Your current tile coordinates"
          >
            <Crosshair size={11} />
            You: ({adminTx}, {adminTy})
          </span>
          <button
            type="button"
            data-testid="admin-entity-refresh-btn"
            onClick={() => onRefreshEntities?.()}
            className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase bg-[#0b1b36] text-[#7dd3fc] border border-[#38bdf8]/60 hover:bg-[#0c3559] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="Refresh active players and NPCs in this world"
          >
            <RefreshCw size={11} />
            Sync
          </button>
          {!embedded && onClose && (
            <WindowCloseButton
              size="sm"
              testId="admin-entity-close-btn"
              ariaLabel="Close Entity Management"
              onClick={onClose}
            />
          )}
        </div>
      </div>

      {/* Status Notice */}
      {statusToast && (
        <div
          data-testid="admin-entity-toast"
          className="px-3 py-1.5 bg-[#052e16]/90 border-b border-[#34d399]/60 text-[#6ee7b7] text-[11px] font-medium flex items-center justify-between shrink-0"
        >
          <span>{statusToast}</span>
          <button
            type="button"
            onClick={() => setStatusToast(null)}
            className="text-[#6ee7b7]/80 hover:text-white cursor-pointer"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* STEP 2: FULL-SCREEN ENTITY TELEPORT & DETAIL SUB-VIEW */}
      {stepView === 'detail' && selectedEntity ? (
        <div
          data-testid="admin-entity-detail-view"
          className="flex-1 overflow-y-auto p-3 flex flex-col gap-3"
        >
          {/* Entity Identity Card */}
          <div className="p-3 rounded-[9px] bg-[#0e1c36]/90 border border-[#38bdf8]/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-[8px] flex items-center justify-center shrink-0 border ${
                  selectedEntity.kind === 'player'
                    ? 'bg-[#0a2544] border-[#38bdf8]/65 text-[#7dd3fc]'
                    : 'bg-[#3b2506]/80 border-[#f5b942]/65 text-[#fde68a]'
                }`}
              >
                {selectedEntity.itemId ? (
                  <img
                    src={getItemIconUrl(selectedEntity.itemId)}
                    alt={selectedEntity.name}
                    className="w-8 h-8 pixelated"
                  />
                ) : (
                  <User size={22} />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-[#ecf6ff]">{selectedEntity.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-[4px] text-[10px] font-bold uppercase border ${
                      selectedEntity.kind === 'player'
                        ? 'bg-[#0a2544] text-[#7dd3fc] border-[#38bdf8]/55'
                        : 'bg-[#3b2506]/80 text-[#fde68a] border-[#f5b942]/55'
                    }`}
                  >
                    {selectedEntity.kind === 'player'
                      ? selectedEntity.role === 'admin'
                        ? 'Admin Player'
                        : 'Live Player'
                      : 'World NPC'}
                  </span>
                  {typeof selectedEntity.level === 'number' && (
                    <span className="text-xs font-mono font-bold text-[#38bdf8]">
                      Lv.{selectedEntity.level}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1 text-xs font-mono text-[#96b7d8]">
                  <MapPin size={13} className="text-[#38bdf8] shrink-0" />
                  <span>
                    Current Tile:{' '}
                    <strong className="text-[#ecf6ff]">
                      ({selectedEntity.tx}, {selectedEntity.ty})
                    </strong>{' '}
                    · Bounds 0–{maxX}, 0–{maxY}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="admin-entity-summon-btn"
              onClick={() => handleSummonEntity(selectedEntity)}
              className="px-3.5 py-2 rounded-[8px] text-xs font-bold uppercase tracking-wider bg-[#059669] hover:bg-[#047857] text-white border border-[#6ee7b7]/65 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Sparkles size={14} />
              Summon to My Tile ({adminTx}, {adminTy})
            </button>
          </div>

          {/* Coordinate Teleport Matrix (Auto-Reflows for Portrait vs Landscape) */}
          <div
            className={`grid gap-3 ${
              isPortrait ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
            }`}
          >
            {/* Target Coordinates Input Box */}
            <div className="p-3 rounded-[9px] bg-[#0e1c36]/90 border border-[#2c537e] flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#ecf6ff] flex items-center gap-1.5">
                  <Navigation size={13} className="text-[#38bdf8]" />
                  Target Tile Coordinates
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTargetX(String(adminTx));
                    setTargetY(String(adminTy));
                  }}
                  className="px-2 py-0.5 rounded-[5px] bg-[#0c3559] border border-[#38bdf8]/60 text-[10px] font-bold text-[#7dd3fc] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Use My Coords ({adminTx}, {adminTy})
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1 text-[11px] font-bold text-[#cbdcf0]">
                  <span>Tile X (0 – {maxX})</span>
                  <input
                    data-testid="admin-entity-target-x"
                    type="number"
                    min={0}
                    max={maxX}
                    value={targetX}
                    onChange={(e) => setTargetX(e.target.value)}
                    className="hud-input w-full px-2.5 py-1.5 text-sm font-mono font-bold"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] font-bold text-[#cbdcf0]">
                  <span>Tile Y (0 – {maxY})</span>
                  <input
                    data-testid="admin-entity-target-y"
                    type="number"
                    min={0}
                    max={maxY}
                    value={targetY}
                    onChange={(e) => setTargetY(e.target.value)}
                    className="hud-input w-full px-2.5 py-1.5 text-sm font-mono font-bold"
                  />
                </label>
              </div>

              <button
                type="button"
                data-testid="admin-entity-teleport-btn"
                onClick={handleTeleportSelected}
                className="w-full py-2.5 rounded-[8px] text-xs font-bold uppercase tracking-wider bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#7dd3fc]/70 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Navigation size={14} />
                Teleport {selectedEntity.name} to ({targetX}, {targetY})
              </button>
            </div>

            {/* Quick Coordinate Presets & Relative Offsets */}
            <div className="p-3 rounded-[9px] bg-[#0e1c36]/90 border border-[#2c537e] flex flex-col gap-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#ecf6ff] flex items-center gap-1.5">
                <Compass size={13} className="text-[#38bdf8]" />
                Quick Coordinate Presets
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: 'Admin Position', tx: adminTx, ty: adminTy },
                  { label: 'World Center Surface', tx: Math.floor(maxX / 2), ty: 28 },
                  { label: 'Left Border', tx: 4, ty: 28 },
                  { label: 'Right Border', tx: Math.max(4, maxX - 4), ty: 28 },
                  { label: 'Sky Platform (Y=10)', tx: selectedEntity.tx, ty: 10 },
                  { label: 'Deep Cavern (Y=48)', tx: selectedEntity.tx, ty: Math.min(maxY, 48) },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setTargetX(String(preset.tx));
                      setTargetY(String(preset.ty));
                    }}
                    className="px-2.5 py-1.5 rounded-[7px] bg-[#071122] hover:bg-[#0c2644] border border-[#2c537e] hover:border-[#38bdf8] text-left flex flex-col cursor-pointer transition-colors"
                  >
                    <span className="text-[10px] font-bold text-[#ecf6ff]">{preset.label}</span>
                    <span className="text-[10px] font-mono text-[#7dd3fc]">
                      ({preset.tx}, {preset.ty})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* STEP 1: ENTITY ROSTER SUB-VIEW */
        <>
          {/* Search & Filter Row */}
          <div className="p-2.5 bg-[#0c1830]/90 border-b border-[#2c537e]/80 flex flex-col gap-2 shrink-0">
            <div className={`flex ${isPortrait ? 'flex-col' : 'items-center'} gap-2`}>
              <div className="relative flex-1">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7fa4c8]"
                />
                <input
                  data-testid="admin-entity-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search players, NPCs, or coordinates..."
                  className="hud-input w-full pl-8 pr-7 py-1.5 text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#96b7d8] hover:text-[#ecf6ff] cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {(
                  [
                    { id: 'all', label: `All (${entities.length})` },
                    { id: 'player', label: `Players (${playerCount})` },
                    { id: 'npc', label: `NPCs (${npcCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`admin-entity-filter-${tab.id}`}
                    onClick={() => setKindFilter(tab.id)}
                    className={`px-2 py-1 rounded-[7px] text-[10px] font-bold uppercase tracking-wider border cursor-pointer transition-colors whitespace-nowrap ${
                      kindFilter === tab.id
                        ? 'bg-[#0c3559] text-[#ecf6ff] border-[#38bdf8]'
                        : 'bg-[#081223] text-[#96b7d8] border-[#284a70] hover:text-[#ecf6ff]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Entity Roster Grid (Auto-Reflows 1 col in Portrait, 2 cols in Landscape) */}
          <div className="flex-1 overflow-y-auto p-2.5">
            {filteredEntities.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center py-8 text-center text-[#96b7d8]">
                <Users size={26} className="text-[#4b7fb3] mb-2" />
                <p className="text-xs font-semibold text-[#ecf6ff]">
                  No matching players or NPCs found in {activeWorldName}
                </p>
                <p className="text-[11px] text-[#96b7d8] mt-0.5">
                  Click Sync to refresh active entities in this world.
                </p>
              </div>
            ) : (
              <div
                className={`grid gap-2 ${
                  isPortrait ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
                }`}
              >
                {filteredEntities.map((entity) => {
                  const isSelected = selectedEntityId === entity.entityId;
                  const iconUrl = entity.itemId ? getItemIconUrl(entity.itemId) : null;
                  return (
                    <div
                      key={entity.entityId}
                      data-testid={`admin-entity-row-${entity.entityId}`}
                      onClick={() => handleSelectEntity(entity)}
                      className={`p-2.5 rounded-[8px] border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#0c3559]/85 border-[#38bdf8]'
                          : 'bg-[#0e1c36]/88 border-[#284a70] hover:border-[#38bdf8] hover:bg-[#122647]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-[7px] flex items-center justify-center shrink-0 border ${
                            entity.kind === 'player'
                              ? 'bg-[#0a2544] border-[#38bdf8]/60 text-[#7dd3fc]'
                              : 'bg-[#3b2506]/80 border-[#f5b942]/60 text-[#fde68a]'
                          }`}
                        >
                          {iconUrl ? (
                            <img src={iconUrl} alt={entity.name} className="w-6 h-6 pixelated" />
                          ) : (
                            <User size={18} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-xs text-[#ecf6ff] truncate">
                              {entity.name}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-[4px] text-[9px] font-bold uppercase border ${
                                entity.kind === 'player'
                                  ? 'bg-[#0a2544] text-[#7dd3fc] border-[#38bdf8]/50'
                                  : 'bg-[#3b2506]/80 text-[#fde68a] border-[#f5b942]/50'
                              }`}
                            >
                              {entity.kind === 'player'
                                ? entity.role === 'admin'
                                  ? 'Admin'
                                  : 'Player'
                                : 'NPC'}
                            </span>
                            {typeof entity.level === 'number' && (
                              <span className="text-[10px] font-mono text-[#96b7d8]">
                                Lv.{entity.level}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-mono text-[#96b7d8]">
                            <MapPin size={11} className="text-[#38bdf8] shrink-0" />
                            <span>
                              Tile ({entity.tx}, {entity.ty})
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-testid={`admin-entity-row-summon-${entity.entityId}`}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            handleSummonEntity(entity);
                          }}
                          className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#052e16]/85 text-[#6ee7b7] border border-[#34d399]/65 hover:bg-[#064e3b] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title={`Summon ${entity.name} to (${adminTx}, ${adminTy})`}
                        >
                          <Sparkles size={11} />
                          Summon
                        </button>
                        <span className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase bg-[#0a2544] text-[#7dd3fc] border border-[#38bdf8]/55 whitespace-nowrap">
                          Coords →
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default AdminEntityPanel;

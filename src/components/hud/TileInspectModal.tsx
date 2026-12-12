import React, { lazy, Suspense, useEffect, useState } from 'react';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import {
  CROP_SPECS,
  getEffectiveMatteragenIntervalMs,
  getItemDef,
  getMatteragenBranch,
  isCropItem,
  ITEM_IDS,
  MATTERAGEN_UPGRADE_COSTS,
} from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import type { TileInspectInfo } from '../../game/engine.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot, UserRole, WorldSummary } from '../../game/network.ts';
import { isOpeningFrameTickLocked, openingFrameTick } from '../../game/openingFrameTick.ts';
import { getItemIconUrl, getNpcPortraitUrl } from '../../game/pixelArt.ts';
import type { RiftTier } from '../../game/rifts.ts';
import {
  FISH_ARCHIVE_UPGRADE_MIN_LEVEL,
  FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST,
  getCropMasteryRequiredLevel,
  VAULTBOX_UPGRADE_DIGIBITS_COST,
  VAULTBOX_UPGRADE_MIN_LEVEL,
  worldXpForNextLevel,
} from '../../game/rules.ts';
import { NEXUS_DOOR_DESTINATIONS } from '../../game/worldGen.ts';
import { AnimatedCurrencyValue } from '../AnimatedCurrencyValue.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { PixobyteIcon } from '../PixobyteIcon.tsx';
import { WindowCloseButton } from '../WindowCloseButton.tsx';
import { DisplayBlockModal } from './DisplayBlockModal.tsx';
import { FishArchiveModal } from './FishArchiveModal.tsx';
import { GuestbookModal } from './GuestbookModal.tsx';
import { MannequinModal } from './MannequinModal.tsx';
import { HudLazyFallback } from './HudLazyFallback.tsx';
import { RiftTerminalModal } from './RiftTerminalModal.tsx';
import { ScenicModulatorModal } from './ScenicModulatorModal.tsx';

const BytomergeTerminalModal = lazy(() =>
  import('../BytomergeTerminalModal.tsx').then((m) => ({ default: m.BytomergeTerminalModal }))
);
const AtmPanel = lazy(() =>
  import('../MachinePanels.tsx').then((m) => ({ default: m.AtmPanel }))
);
const BfgPanel = lazy(() =>
  import('../MachinePanels.tsx').then((m) => ({ default: m.BfgPanel }))
);
const FurnacePanel = lazy(() =>
  import('../MachinePanels.tsx').then((m) => ({ default: m.FurnacePanel }))
);
const OreCrusherPanel = lazy(() =>
  import('../MachinePanels.tsx').then((m) => ({ default: m.OreCrusherPanel }))
);
const VaultboxPanel = lazy(() =>
  import('../MachinePanels.tsx').then((m) => ({ default: m.VaultboxPanel }))
);

if (import.meta.env.DEV) {
  void import('../BytomergeTerminalModal.tsx');
  void import('../MachinePanels.tsx');
}

export interface TileInspectModalProps {
  inspectInfo: TileInspectInfo | null;
  playerId: string;
  playerName: string;
  role: UserRole;
  adminWorldEdit: boolean;
  worldName: string;
  worldOwnerId: string | null;
  worldXp: number;
  worldLevel: number;
  worldCoreTokens: number;
  worldHasFurnaceExpansion: boolean;
  worldHasVaultboxExpansion: boolean;
  worldHasFishArchiveExpansion: boolean;
  playerCount: number;
  coords: { tx: number; ty: number };
  gems: number;
  alterbits: number;
  pixobytes: number;
  unclaimedWl: number;
  nowMs: number;
  gameConfig: GameConfig;
  inventory: InventorySlot[];
  cropMasteryLevel?: number;
  worlds: WorldSummary[];
  riftCompletions: Record<number, number>;
  riftPermits: Record<number, boolean>;
  onDismissInspect: () => void;
  onVendorAction?: (opts: {
    action:
      | 'reclaim_hoe'
      | 'buy_hoe'
      | 'buy_seed'
      | 'sell_crop'
      | 'sell_all_crops'
      | 'sell_cart'
      | 'buy_pixobyte';
    itemId?: number;
    qty?: number;
    currency?: 'gems' | 'alterbits' | 'digibits';
    cart?: Array<{ itemId: number; qty: number }>;
  }) => void;
  onRiftAction?: (action: 'buy_permit' | 'buy_key' | 'enter_rift', tier: RiftTier) => void;
  onNexusTeleport?: (targetX: number, targetY: number, label?: string) => void;
  onRefreshWorlds: () => void;
  onJoinWorld: (name: string) => void;
  onCreateWorld: (name: string, terraBlast: boolean) => void;
  onStartWorldCoreVaultboxPlacement?: () => void;
  onStartWorldCoreFishArchivePlacement?: () => void;
  onOpenExchange: () => void;
}

export const TileInspectModal: React.FC<TileInspectModalProps> = ({
  inspectInfo,
  playerId,
  playerName,
  role,
  adminWorldEdit,
  worldName,
  worldOwnerId,
  worldXp,
  worldLevel,
  worldCoreTokens,
  worldHasFurnaceExpansion,
  worldHasVaultboxExpansion,
  worldHasFishArchiveExpansion,
  playerCount,
  coords,
  gems,
  alterbits,
  pixobytes,
  unclaimedWl,
  nowMs,
  gameConfig,
  inventory,
  cropMasteryLevel = 1,
  worlds,
  riftCompletions,
  riftPermits,
  onDismissInspect,
  onVendorAction,
  onRiftAction,
  onNexusTeleport,
  onRefreshWorlds,
  onJoinWorld,
  onCreateWorld,
  onStartWorldCoreVaultboxPlacement,
  onStartWorldCoreFishArchivePlacement,
  onOpenExchange,
}) => {
  const { dispatchTileAction, makeTxId } = useGameActions();

  // Inspector local form state
  const [editorInput, setEditorInput] = useState('');
  const [signDraft, setSignDraft] = useState('');
  const [vmItemId, setVmItemId] = useState<number>(ITEM_IDS.GP_DIRT);
  const [vmStockQty, setVmStockQty] = useState<number>(5);
  const [vmPriceItemId, setVmPriceItemId] = useState<number>(ITEM_IDS.GP_RED_BRICKS);
  const [vmPriceQty, setVmPriceQty] = useState<number>(1);
  const [doorTargetX, setDoorTargetX] = useState<number>(25);
  const [doorTargetY, setDoorTargetY] = useState<number>(27);
  const [doorLabel, setDoorLabel] = useState<string>('');
  const [newWorldName, setNewWorldName] = useState('');
  const [useTerraBlast, setUseTerraBlast] = useState(false);
  const [guestInputName, setGuestInputName] = useState('');

  // Crop Trader dialogue, Category Selection, Buy menu, and Sell cart state
  const [traderView, setTraderView] = useState<'dialogue' | 'buy_categories' | 'buy' | 'sell'>('dialogue');
  const [expandedSeedId, setExpandedSeedId] = useState<number | null>(null);
  const [buyQtyInput, setBuyQtyInput] = useState<string>('1');
  const [selectedSellItemId, setSelectedSellItemId] = useState<number | null>(null);
  const [sellPromptMode, setSellPromptMode] = useState<'choice' | 'custom'>('choice');
  const [sellCustomInput, setSellCustomInput] = useState<string>('1');
  const [sellCart, setSellCart] = useState<Record<number, number>>({});

  useEffect(() => {
    setTraderView('dialogue');
    setExpandedSeedId(null);
    setBuyQtyInput('1');
    setSelectedSellItemId(null);
    setSellPromptMode('choice');
    setSellCustomInput('1');
    setSellCart({});
    setGuestInputName('');
  }, [inspectInfo?.tx, inspectInfo?.ty, inspectInfo?.isGreensVendor]);

  useEffect(() => {
    if (inspectInfo?.signText !== undefined && inspectInfo?.signText !== null) {
      setSignDraft(inspectInfo.signText);
    }
    if (inspectInfo?.vendingMachine) {
      const vm = inspectInfo.vendingMachine;
      if (vm.stockItemId > 0) setVmItemId(vm.stockItemId);
      if (vm.priceItemId > 0) setVmPriceItemId(vm.priceItemId);
      if (vm.priceQty > 0) setVmPriceQty(vm.priceQty);
    }
    if (inspectInfo?.doorLink) {
      setDoorTargetX(inspectInfo.doorLink.targetX);
      setDoorTargetY(inspectInfo.doorLink.targetY);
      setDoorLabel(inspectInfo.doorLink.label ?? '');
    } else if (inspectInfo?.isDoor) {
      setDoorTargetX(coords.tx);
      setDoorTargetY(coords.ty);
      setDoorLabel('');
    }
  }, [inspectInfo, coords.tx, coords.ty]);

  if (!inspectInfo) return null;

  const getQty = (itemId: number) => inventory.find((s) => s.itemId === itemId)?.qty ?? 0;
  const tradeablesInBag = inventory.filter((s) => {
    const d = getItemDef(s.itemId);
    return d && d.tradeable && s.qty > 0 && s.itemId !== ITEM_IDS.FIST && s.itemId !== ITEM_IDS.WRENCH;
  });
  const activeLock = inspectInfo.shareLock ?? null;
  const isAdminBypass = role === 'admin' && adminWorldEdit;
  const isLockOwner = activeLock?.ownerId === playerId || isAdminBypass;
  const myRealms = worlds.filter((world) => world.ownerId === playerId);

  if (inspectInfo.isPixobyteDigichange) {
    return (
      <Suspense fallback={<HudLazyFallback label="Loading Bytomerge Terminal..." />}>
        <BytomergeTerminalModal
          gems={gems}
          alterbits={alterbits}
          pixobytes={pixobytes}
          inventory={inventory}
          unclaimedWl={unclaimedWl}
          coreTokens={worldCoreTokens}
          onBuyPixobyte={(qty) =>
            onVendorAction?.({
              action: 'buy_pixobyte',
              qty,
              currency: 'digibits',
            })
          }
          onClose={onDismissInspect}
        />
      </Suspense>
    );
  }

  if (inspectInfo.isRiftTerminal) {
    return (
      <RiftTerminalModal
        gems={gems}
        pixobytes={pixobytes}
        inventory={inventory}
        riftCompletions={riftCompletions}
        riftPermits={riftPermits}
        isAdminBypass={role === 'admin'}
        onRiftAction={(action, tier) => onRiftAction?.(action, tier)}
        onClose={onDismissInspect}
      />
    );
  }

  const isNpcMenu = Boolean(inspectInfo.isGreensVendor || inspectInfo.isLandlord);
  const isMannequinPanel = Boolean(inspectInfo.mannequin);
  const isMachinePanel = Boolean(inspectInfo.furnace || inspectInfo.oreCrusher);

  // Content-fitted overlay dimensions tailored to what each NPC sub-view actually renders
  const npcOverlaySizeClass = inspectInfo.isLandlord
    ? 'w-full max-w-[520px] max-h-[min(82dvh,560px)]'
    : traderView === 'buy'
      ? 'w-full max-w-[820px] max-h-[min(84dvh,640px)]'
      : traderView === 'sell'
        ? 'w-full max-w-[680px] max-h-[min(84dvh,620px)]'
        : 'w-full max-w-[500px] max-h-[min(80dvh,520px)]';

  const modalBody = (
    <div
      key={`${inspectInfo.tx},${inspectInfo.ty},${inspectInfo.fgId}`}
      data-testid={isNpcMenu ? 'npc-fullscreen-window' : 'tile-inspect-window'}
      onClick={isNpcMenu ? (e) => e.stopPropagation() : undefined}
      className={`pointer-events-auto pixel-box hud-window-enter ${
        isNpcMenu
          ? `relative ${npcOverlaySizeClass} p-3.5 sm:p-4 text-sm text-[#ecf6ff] flex flex-col gap-3 overflow-hidden shadow-[0_22px_56px_rgba(2,6,23,0.92)] transition-[max-width,max-height] duration-250 ease-out`
          : `p-2.5 ${
              isMannequinPanel
                ? 'w-[420px] max-w-[95vw]'
                : isMachinePanel
                  ? 'w-[390px] max-w-[94vw]'
                  : 'w-80 max-w-[92vw]'
            } max-h-[calc(100dvh-12rem)] overflow-y-auto text-xs text-[#ecf6ff] flex flex-col gap-2`
      }`}
    >
      <div
        className={`pixel-box-header ${
          isNpcMenu
            ? '-mx-3.5 -mt-3.5 sm:-mx-4 sm:-mt-4 px-3.5 py-2.5'
            : '-mx-2.5 -mt-2.5 px-2.5 py-1.5'
        } flex items-center justify-between gap-2 shrink-0`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {inspectInfo.isGreensVendor && traderView !== 'dialogue' && (
            <button
              type="button"
              data-testid="trader-back-button"
              onClick={() => {
                if (isOpeningFrameTickLocked()) return;
                openingFrameTick();
                if (traderView === 'buy') {
                  setTraderView('buy_categories');
                  setExpandedSeedId(null);
                } else {
                  setTraderView('dialogue');
                  setExpandedSeedId(null);
                  setSelectedSellItemId(null);
                }
              }}
              className="px-2.5 py-1 rounded-[6px] bg-[#0c1d36] border border-[#36628f] text-xs font-pixel text-[#ecf6ff] hover:border-[#38bdf8] cursor-pointer shrink-0"
            >
              ← Back
            </button>
          )}
          <span
            className={`ui-pixel-heading ${
              isNpcMenu ? 'text-xs sm:text-sm' : 'text-[11px]'
            } text-[#ecf6ff] truncate`}
          >
            {inspectInfo.isGreensVendor
              ? traderView === 'buy_categories'
                ? 'Farmer Market · Select Category'
                : traderView === 'buy'
                  ? 'Farmer Market · Crop Seeds'
                  : traderView === 'sell'
                    ? 'Farmer Market · Sell Crops'
                    : 'Farmer · Fresh Greens Trader'
              : inspectInfo.isLandlord
                ? 'Realm Steward · Personal World Sanctuary'
                : isMannequinPanel
                  ? `Wearable Mannequin (${inspectInfo.tx}, ${inspectInfo.ty})`
                  : `${inspectInfo.fgName} (${inspectInfo.tx}, ${inspectInfo.ty})`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {inspectInfo.isGreensVendor && (
            <span
              data-testid="trader-header-balance-pill"
              className="px-2.5 py-1 rounded-[7px] bg-[#071122]/95 border border-[#2c537e] inline-flex items-center gap-1.5 font-mono-num font-bold text-xs sm:text-sm text-[#ecf6ff] shrink-0"
              title="Current Balance"
            >
              <AnimatedCurrencyValue
                value={alterbits}
                testId="trader-alterbits-ticker"
              />
              <DigiBitsIcon className="w-4 h-4 shrink-0" />
            </span>
          )}
          <WindowCloseButton
            size={isNpcMenu ? 'sm' : 'sm'}
            testId="inspect-close-btn"
            ariaLabel="Close Inspector"
            onClick={() => {
              if (isOpeningFrameTickLocked()) return;
              openingFrameTick();
              onDismissInspect();
            }}
          />
        </div>
      </div>

      {/* NEXUS Single Multi-Way Navigational Door Window */}
      {inspectInfo.isNexusDoor && (
        <div
          data-testid="nexus-multiway-door-window"
          className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2 hud-subview-enter"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-pixel text-[11px] text-[#38bdf8]">
              NEXUS GATEWAY
            </h3>
            <span className="px-1.5 py-0.5 rounded-[6px] bg-[#0a2744] border border-[#38bdf8]/55 text-[9px] font-mono-num font-bold text-[#7dd3fc]">
              TELEPORT
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            {NEXUS_DOOR_DESTINATIONS.map((dest) => (
              <button
                key={dest.id}
                type="button"
                data-testid={`nexus-door-dest-${dest.id}`}
                onClick={() => {
                  if (isOpeningFrameTickLocked()) return;
                  openingFrameTick(6);
                  onNexusTeleport?.(dest.tx, dest.ty, dest.label);
                  onDismissInspect();
                }}
                className="pixel-slot p-2 text-left flex items-center justify-between gap-2 cursor-pointer hover:!border-[#38bdf8] transition-colors"
              >
                <span className="font-pixel text-[10px] text-[#ecf6ff]">
                  {dest.label}
                </span>
                <span className="text-[9px] font-mono-num text-[#7dd3fc] font-bold">
                  ({dest.tx}, {dest.ty})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Player-World Background Door Data Editor (Wrench & authorized builders only) */}
      {inspectInfo.isDoor && !inspectInfo.isNexusDoor && inspectInfo.canEditDoor && (
        <div
          data-testid="gateway-door-panel"
          className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel text-[10px] text-[#38bdf8]">
              DOOR DATA
            </span>
            <span className="text-[10px] font-mono-num text-[#fde68a] font-bold">
              {inspectInfo.doorLink
                ? `(${inspectInfo.doorLink.targetX}, ${inspectInfo.doorLink.targetY})`
                : 'Unlinked'}
            </span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              dispatchTileAction('configure_door', inspectInfo.tx, inspectInfo.ty, {
                targetX: doorTargetX,
                targetY: doorTargetY,
                label: doorLabel.trim() || undefined,
              });
            }}
            className="hud-subpanel p-2 flex flex-col gap-1.5"
          >
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-0.5 text-[10px] text-[#96b7d8] font-semibold">
                <span>Target X</span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={doorTargetX}
                  onChange={(e) => setDoorTargetX(Number(e.target.value))}
                  className="hud-input px-2 py-1 text-xs font-mono-num"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[10px] text-[#96b7d8] font-semibold">
                <span>Target Y</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={doorTargetY}
                  onChange={(e) => setDoorTargetY(Number(e.target.value))}
                  className="hud-input px-2 py-1 text-xs font-mono-num"
                />
              </label>
            </div>
            <input
              type="text"
              maxLength={32}
              value={doorLabel}
              onChange={(e) => setDoorLabel(e.target.value)}
              placeholder="Label (optional)"
              className="hud-input px-2 py-1 text-xs"
            />
            <button
              type="submit"
              data-testid="save-gateway-door-btn"
              className="pixel-btn pixel-btn-primary w-full !py-1 !text-[10px]"
            >
              Save Link
            </button>
          </form>
        </div>
      )}

      {/* Share Lock Permissions Panel */}
      {activeLock && (
        <div className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#5eead4]">
              {getItemDef(activeLock.itemId)?.name ?? 'Share Lock'} · {activeLock.width}×{activeLock.height}
            </span>
            <span className="text-[10px] text-[#7dd3fc] font-bold">{activeLock.ownerName}</span>
          </div>
          <div className="flex flex-col gap-1">
            {Object.entries(activeLock.access ?? {}).length === 0 ? (
              <span className="text-[11px] text-[#96b7d8]">No shared editors.</span>
            ) : Object.entries(activeLock.access ?? {}).map(([targetId, grant]) => (
              <div key={targetId} className="pixel-slot p-2 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#ecf6ff]">{grant.playerName}</span>
                  {isLockOwner && <button type="button" onClick={() => dispatchTileAction('lock', inspectInfo.tx, inspectInfo.ty, { removeEditorId: targetId })} className="text-[#fca5a5] hover:text-[#fecaca] font-bold cursor-pointer">Revoke</button>}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['build', 'break', 'interact'] as const).map((permission) => (
                    <button key={permission} type="button" disabled={!isLockOwner}
                      onClick={() => dispatchTileAction('lock', inspectInfo.tx, inspectInfo.ty, { permissionTargetId: targetId, permissions: { [permission]: !grant.permissions[permission] } })}
                      className={`px-1 py-1 rounded-[7px] border text-[10px] font-bold capitalize ${grant.permissions[permission] ? 'bg-[#052e16]/85 border-[#34d399]/70 text-[#6ee7b7]' : 'bg-[#450a0a]/80 border-[#f87171]/60 text-[#fca5a5]'} ${isLockOwner ? 'cursor-pointer' : 'cursor-default'}`}>
                      {permission}: {grant.permissions[permission] ? 'On' : 'Off'}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {isLockOwner && (
            <form onSubmit={(e) => { e.preventDefault(); if (editorInput.trim()) { dispatchTileAction('lock', inspectInfo.tx, inspectInfo.ty, { addEditorName: editorInput.trim() }); setEditorInput(''); } }} className="flex gap-1.5">
              <input type="text" value={editorInput} onChange={(e) => setEditorInput(e.target.value)} placeholder="Username..." className="hud-input flex-1 min-w-0 px-2 py-1 text-xs" />
              <button type="submit" className="pixel-btn pixel-btn-emerald !px-2.5 !py-1 !text-[10px]">Grant</button>
            </form>
          )}
        </div>
      )}

      {/* Nexus Landlord: near-full-screen personal realm management */}
      {inspectInfo.isLandlord && worldName === 'NEXUS' && (
        <div
          data-testid="landlord-npc-panel"
          className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3.5 w-full pt-1 pr-0.5"
        >
          <div className="hud-subpanel p-4 flex items-center gap-4">
            <img
              src={getNpcPortraitUrl('landlord')}
              alt="Realm Steward"
              className="w-16 h-16 pixelated shrink-0 rounded-[9px] bg-[#071122] border-2 border-[#f5b942]/80 overflow-hidden"
              referrerPolicy="no-referrer"
            />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-pixel text-sm sm:text-base text-[#fde68a]">
                  REALM STEWARD
                </h3>
                <button
                  type="button"
                  onClick={onRefreshWorlds}
                  className="px-3 py-1 rounded-[6px] bg-[#0c1d36] border border-[#36628f] text-xs text-[#38bdf8] hover:text-[#7dd3fc] font-bold cursor-pointer"
                >
                  Refresh
                </button>
              </div>
              <p className="text-xs sm:text-sm text-[#ecf6ff] leading-relaxed">
                &ldquo;Greetings, <strong className="font-bold text-[#7dd3fc]">{playerName}</strong>. I oversee all personal 50×40 sovereign worlds anchored to the Nexus.&rdquo;
              </p>
            </div>
          </div>

          <div className="hud-subpanel p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-bold text-[#5eead4]">
                My Realm ({myRealms.length}/1)
              </span>
              <span className="text-xs text-[#96b7d8]">
                50×40 Personal World Sanctuary
              </span>
            </div>
            {myRealms.map((realm) => (
              <button
                key={realm.name}
                type="button"
                onClick={() => onJoinWorld(realm.name)}
                className="pixel-slot flex items-center justify-between p-4 text-left cursor-pointer hover:!border-[#38bdf8] transition-colors"
              >
                <span className="font-bold text-base text-[#ecf6ff]">
                  {realm.name}
                </span>
                <span className="px-3 py-1 rounded-[6px] bg-[#0a2744] border border-[#38bdf8]/65 text-xs sm:text-sm text-[#7dd3fc] font-mono-num font-bold">
                  {realm.playerCount}/10 · Enter Realm
                </span>
              </button>
            ))}
            {myRealms.length === 0 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newWorldName.trim()) {
                    onCreateWorld(newWorldName.trim(), useTerraBlast);
                    setNewWorldName('');
                    setUseTerraBlast(false);
                  }
                }}
                className="border-t border-[#2c537e]/50 pt-3 flex flex-col gap-3"
              >
                <input
                  value={newWorldName}
                  onChange={(e) => setNewWorldName(e.target.value.toUpperCase())}
                  maxLength={20}
                  placeholder="Realm name..."
                  className="hud-input w-full px-3.5 py-2.5 text-sm uppercase font-bold"
                />
                {getQty(ITEM_IDS.WORLD_BLAST) > 0 && (
                  <label className="flex items-center gap-2 text-xs sm:text-sm text-[#c4b5fd] font-semibold">
                    <input
                      type="checkbox"
                      checked={useTerraBlast}
                      onChange={(e) => setUseTerraBlast(e.target.checked)}
                    />
                    World Blast ({getQty(ITEM_IDS.WORLD_BLAST)})
                  </label>
                )}
                <button
                  type="submit"
                  disabled={
                    !newWorldName.trim() ||
                    (useTerraBlast && getQty(ITEM_IDS.WORLD_BLAST) < 1)
                  }
                  className="pixel-btn pixel-btn-emerald w-full disabled:opacity-40 !py-2.5 !text-xs sm:!text-sm"
                >
                  Create Realm
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* WorldCore: Streamlined View + Lv.5 Furnace Expansion */}
      {inspectInfo.isWorldCore && inspectInfo.worldLock && (() => {
        const nextWorldXp = worldXpForNextLevel(worldLevel, gameConfig?.datasets?.worldCoreXp);
        const worldXpPct = Math.min(100, Math.round((worldXp / Math.max(1, nextWorldXp)) * 100));
        const isOwner = inspectInfo.worldLock.ownerId === playerId;
        const canUnlockFurnace = isOwner && alterbits >= 2500 && worldCoreTokens >= 3;
        return (
          <div
            data-testid="world-view-panel"
            className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-pixel text-[11px] text-[#fde68a]">WORLDCORE</h3>
              <span
                data-testid="world-level-badge"
                className="px-1.5 py-0.5 rounded-[6px] bg-[#3b2506]/80 border border-[#f5b942]/60 text-[10px] font-mono-num font-bold text-[#fde68a]"
              >
                WORLD LVL {formatHudNumber(worldLevel)}
              </span>
            </div>

            {/* World XP Bar */}
            <div className="hud-subpanel p-2 flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#5eead4]">World XP</span>
                <span
                  data-testid="world-xp-readout"
                  className="font-mono-num font-bold text-[#fde68a]"
                >
                  {formatHudNumber(worldXp)} / {formatHudNumber(nextWorldXp)}
                </span>
              </div>
              <div className="h-2 rounded-[6px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
                <div
                  className="h-full rounded-[4px] bg-[#f5b942] transition-[width] duration-200"
                  style={{ width: `${worldXpPct}%` }}
                />
              </div>
            </div>

            {/* Core Tokens Counter */}
            <div
              data-testid="world-core-tokens-card"
              className="rounded-[8px] bg-[#0a2540]/85 border border-[#38bdf8]/50 px-2 py-1.5 flex items-center justify-between gap-2"
            >
              <span className="font-pixel text-[10px] text-[#ecf6ff]">Core Tokens</span>
              <span
                data-testid="world-core-tokens"
                className="px-2 py-0.5 rounded-[6px] bg-[#060d1b] border border-[#38bdf8]/60 font-mono-num text-xs font-bold text-[#7dd3fc]"
              >
                {formatHudNumber(worldCoreTokens)}
              </span>
            </div>

            <div className="pixel-slot px-2 py-1.5 text-[11px] text-[#96b7d8] flex items-center justify-between gap-2">
              <span className="truncate">Owner: <strong className="text-[#ecf6ff]">{inspectInfo.worldLock.ownerName}</strong></span>
              <span
                data-testid="worldcore-access-status"
                className={`px-1.5 py-0.5 rounded-[5px] border text-[9px] font-bold shrink-0 ${
                  inspectInfo.worldLock.publicAccess
                    ? 'bg-[#082f49]/85 border-[#38bdf8]/65 text-[#7dd3fc]'
                    : 'bg-[#171236]/85 border-[#a78bfa]/65 text-[#ddd6fe]'
                }`}
              >
                {inspectInfo.worldLock.publicAccess ? 'Open to Public' : 'Private'}
              </span>
              <span className="font-mono-num text-[#7dd3fc] font-bold shrink-0">{playerCount}/10</span>
            </div>

            {/* Owner Access Controls: Open to Public toggle & Guest Entry whitelist */}
            {(isOwner || role === 'admin') && (() => {
              const lock = inspectInfo.worldLock!;
              const isPublic = Boolean(lock.publicAccess);
              const guestIds = Array.isArray(lock.guests) ? lock.guests : [];
              const guestNames = lock.guestNames ?? {};
              return (
                <div
                  data-testid="worldcore-access-panel"
                  className="hud-subpanel p-2 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-pixel text-[10px] text-[#7dd3fc]">WORLD VISIBILITY</div>
                      <div className="text-[10px] text-[#96b7d8] leading-tight">
                        {isPublic
                          ? 'Listed in Hubs as Open to Public'
                          : 'Private · Visible only to you & Guests'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isPublic}
                      aria-label="Toggle Open to Public"
                      data-testid="worldcore-public-toggle"
                      onClick={() =>
                        dispatchTileAction(
                          'world_core_access',
                          inspectInfo.tx,
                          inspectInfo.ty,
                          { publicAccess: !isPublic }
                        )
                      }
                      className={`hub-press-btn hub-toggle-track relative shrink-0 w-11 h-6 rounded-full border cursor-pointer ${
                        isPublic
                          ? 'bg-[#0ea5e9]/35 border-[#38bdf8] shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                          : 'bg-[#09152b] border-[#a78bfa]/60'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`hub-toggle-thumb block w-4 h-4 rounded-full shadow-sm ${
                          isPublic
                            ? 'translate-x-[22px] bg-[#7dd3fc]'
                            : 'translate-x-[3px] bg-[#c4b5fd]'
                        }`}
                      />
                    </button>
                  </div>

                  <div
                    data-testid="worldcore-guest-panel"
                    className="border-t border-[#2c537e]/50 pt-1.5 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-pixel text-[9.5px] text-[#fde68a]">
                        GUEST ENTRY ({guestIds.length})
                      </span>
                      <span className="text-[9.5px] text-[#96b7d8]">
                        Private entry permission
                      </span>
                    </div>

                    {guestIds.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {guestIds.map((gid) => (
                          <span
                            key={gid}
                            className="hub-inline-morph inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] bg-[#0a1d3a] border border-[#38bdf8]/45 text-[10px] text-[#e0f2fe]"
                          >
                            <span className="font-semibold truncate max-w-[120px]">
                              {guestNames[gid] ?? gid}
                            </span>
                            <button
                              type="button"
                              aria-label={`Revoke guest ${guestNames[gid] ?? gid}`}
                              data-testid={`worldcore-guest-remove-${gid}`}
                              onClick={() =>
                                dispatchTileAction(
                                  'world_core_access',
                                  inspectInfo.tx,
                                  inspectInfo.ty,
                                  { removeGuestId: gid }
                                )
                              }
                              className="text-[#fca5a5] hover:text-[#fecaca] font-bold px-0.5 cursor-pointer"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[10px] text-[#96b7d8]">
                        No guest entries granted yet.
                      </span>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = guestInputName.trim();
                        if (!trimmed) return;
                        dispatchTileAction(
                          'world_core_access',
                          inspectInfo.tx,
                          inspectInfo.ty,
                          { addGuestName: trimmed }
                        );
                        setGuestInputName('');
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        data-testid="worldcore-guest-input"
                        value={guestInputName}
                        onChange={(e) => setGuestInputName(e.target.value)}
                        placeholder="Grant guest username..."
                        maxLength={24}
                        className="hud-input flex-1 min-w-0 px-2 py-1 text-[11px]"
                      />
                      <button
                        type="submit"
                        data-testid="worldcore-guest-add-btn"
                        disabled={!guestInputName.trim()}
                        className="hub-press-btn pixel-btn pixel-btn-emerald !px-2 !py-1 !text-[10px] disabled:opacity-45 shrink-0"
                      >
                        Grant
                      </button>
                    </form>
                  </div>
                </div>
              );
            })()}

            {/* WorldCore Expansion: revealed strictly at World Level 5+, zero teaser prior */}
            {worldLevel >= 5 && !worldHasFurnaceExpansion && (
              <button
                type="button"
                data-testid="worldcore-expansion-btn"
                disabled={!canUnlockFurnace}
                onClick={() =>
                  dispatchTileAction(
                    'unlock_worldcore_furnace',
                    inspectInfo.tx,
                    inspectInfo.ty,
                    {}
                  )
                }
                className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !py-1.5 !text-[10px] gap-1"
              >
                <span>WorldCore Expansion: Furnace (2,500</span>
                <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                <span>· 3 Core Tokens)</span>
              </button>
            )}

            {/* Second Hidden WorldCore Expansion: Lv.7 Vaultbox Upgrade (1,750 Digibits) */}
            {worldLevel >= VAULTBOX_UPGRADE_MIN_LEVEL && !worldHasVaultboxExpansion && (() => {
              const canUnlockVaultbox = isOwner && alterbits >= VAULTBOX_UPGRADE_DIGIBITS_COST;
              return (
                <button
                  type="button"
                  data-testid="worldcore-vaultbox-upgrade-btn"
                  disabled={!canUnlockVaultbox}
                  onClick={() => {
                    onStartWorldCoreVaultboxPlacement?.();
                    onDismissInspect();
                  }}
                  className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !py-1.5 !text-[10px] gap-1"
                >
                  <span>
                    WorldCore Expansion: Vaultbox ({formatHudNumber(VAULTBOX_UPGRADE_DIGIBITS_COST)}
                  </span>
                  <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>)</span>
                </button>
              );
            })()}

            {/* Third Hidden WorldCore Expansion: Lv.10 Endless Fish Archive (25 Pixobytes) */}
            {worldLevel >= FISH_ARCHIVE_UPGRADE_MIN_LEVEL && !worldHasFishArchiveExpansion && (() => {
              const canUnlockFishArchive = isOwner && pixobytes >= FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST;
              return (
                <button
                  type="button"
                  data-testid="worldcore-fish-archive-upgrade-btn"
                  disabled={!canUnlockFishArchive}
                  onClick={() => {
                    onStartWorldCoreFishArchivePlacement?.();
                    onDismissInspect();
                  }}
                  className="pixel-btn pixel-btn-primary w-full disabled:opacity-45 !py-1.5 !text-[10px] gap-1"
                >
                  <span>
                    WorldCore Expansion: Fish Archive ({formatHudNumber(FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST)}
                  </span>
                  <PixobyteIcon size={14} className="shrink-0" />
                  <span>)</span>
                </button>
              );
            })()}
          </div>
        );
      })()}

      {/* Crop Trader: Dialogue Screen -> Category Selection ("Crop Seeds") -> Crop Seed List / Sell Menu */}
      {inspectInfo.isGreensVendor && (() => {
        const harvestedCropsInBag = inventory.filter(
          (s) => isCropItem(s.itemId) && s.qty > 0
        );

        if (traderView === 'dialogue') {
          return (
            <div
              key="trader-dialogue"
              data-testid="greens-vendor-panel"
              className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3.5 w-full pt-1 pr-0.5 hud-subview-enter"
            >
              {/* Trader Dialogue Box */}
              <div className="hud-subpanel p-4 flex items-center gap-4">
                <img
                  src={getNpcPortraitUrl('greens_vendor')}
                  alt="Crop Trader"
                  className="w-16 h-16 pixelated shrink-0 rounded-[9px] bg-[#071122] border-2 border-[#34d399]/80 overflow-hidden"
                  referrerPolicy="no-referrer"
                />
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="font-pixel text-xs sm:text-sm text-[#6ee7b7]">
                    Farmer · Fresh Greens Trader
                  </span>
                  <p className="text-xs sm:text-base text-[#ecf6ff] leading-relaxed">
                    &ldquo;Welcome, <strong className="font-bold text-[#7dd3fc]">{playerName}</strong>! Looking for seeds to plant or ready to trade in your harvest?&rdquo;
                  </p>
                </div>
              </div>

              {/* Player Dialogue Selections */}
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-bold uppercase tracking-wide text-[#96b7d8] px-1">
                  {playerName}
                </span>
                <button
                  type="button"
                  data-testid="trader-dialogue-buy"
                  onClick={() => {
                    if (isOpeningFrameTickLocked()) return;
                    openingFrameTick();
                    setExpandedSeedId(null);
                    setBuyQtyInput('1');
                    setTraderView('buy_categories');
                  }}
                  className="pixel-slot px-4 py-3.5 text-left font-bold text-sm sm:text-base text-[#ecf6ff] hover:!border-[#38bdf8] hover:!bg-[#0c2644] transition-colors cursor-pointer"
                >
                  1. I&apos;m here to Buy
                </button>
                <button
                  type="button"
                  data-testid="trader-dialogue-sell"
                  onClick={() => {
                    if (isOpeningFrameTickLocked()) return;
                    openingFrameTick();
                    setSelectedSellItemId(null);
                    setSellPromptMode('choice');
                    setSellCustomInput('1');
                    setTraderView('sell');
                  }}
                  className="pixel-slot px-4 py-3.5 text-left font-bold text-sm sm:text-base text-[#ecf6ff] hover:!border-[#38bdf8] hover:!bg-[#0c2644] transition-colors cursor-pointer"
                >
                  2. I&apos;m here to sell
                </button>
              </div>
            </div>
          );
        }

        if (traderView === 'buy_categories') {
          return (
            <div
              key="trader-buy-categories"
              data-testid="greens-vendor-panel"
              className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3.5 w-full pt-1 pr-0.5 hud-subview-enter"
            >
              <div
                data-testid="trader-buy-categories"
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <button
                  type="button"
                  data-testid="trader-category-crop-seeds"
                  onClick={() => {
                    if (isOpeningFrameTickLocked()) return;
                    openingFrameTick();
                    setExpandedSeedId(null);
                    setBuyQtyInput('1');
                    setTraderView('buy');
                  }}
                  className="pixel-slot p-4 flex items-center gap-4 text-left cursor-pointer hover:!border-[#38bdf8] hover:!bg-[#0c2644] transition-colors"
                >
                  <div className="w-16 h-16 rounded-[8px] bg-[#071122] border-2 border-[#34d399]/70 flex items-center justify-center shrink-0">
                    <img
                      src={getItemIconUrl(ITEM_IDS.CROP_SEED_RADISH)}
                      alt="Crop Seeds"
                      className="w-11 h-11 pixelated object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-extrabold text-base sm:text-lg text-[#ffffff] tracking-wide">
                      Crop Seeds
                    </span>
                    <span className="text-xs text-[#6ee7b7] font-semibold">
                      {CROP_SPECS.length} Buyable Crop Varieties
                    </span>
                  </div>
                </button>
              </div>
            </div>
          );
        }

        if (traderView === 'buy') {
          const parsedQty = Math.max(
            1,
            Math.min(200, Math.floor(Number(buyQtyInput) || 1))
          );
          const formatGrowDuration = (sec: number): string => {
            if (sec < 60) return `${sec}s`;
            const mins = Math.floor(sec / 60);
            const remSec = sec % 60;
            if (mins < 60) return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
            const hrs = Math.floor(mins / 60);
            const remMins = mins % 60;
            return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
          };
          return (
            <div
              key="trader-buy"
              data-testid="greens-vendor-panel"
              className="flex-1 flex flex-col gap-3 max-w-5xl w-full mx-auto overflow-y-auto pr-1 hud-subview-enter"
            >
              <div className="px-3 py-2 rounded-[8px] bg-[#071122] border border-[#2c537e] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#6ee7b7]">
                  20 Seasonal &amp; Cosmic Crop Tiers (Sorted Lv.1 → Lv.45)
                </span>
                <span className="font-mono-num font-bold text-[#fde68a]">
                  Your Crop Level: Lv.{formatHudNumber(cropMasteryLevel)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 items-start">
                {CROP_SPECS.map((crop) => {
                  const isExpanded = expandedSeedId === crop.seedId;
                  const unitPrice = crop.seedAlterbitPrice;
                  const totalCost = parsedQty * unitPrice;
                  const cleanCropName = crop.name.replace(/\s*Seed$/i, '').trim();
                  const reqCropLevel = getCropMasteryRequiredLevel(crop.seedId);
                  const isLocked = cropMasteryLevel < reqCropLevel;
                  return (
                    <div
                      key={crop.seedId}
                      data-testid={`vendor-seed-${crop.keyBase}`}
                      onClick={() => {
                        if (isOpeningFrameTickLocked()) return;
                        openingFrameTick();
                        if (isExpanded) {
                          setExpandedSeedId(null);
                        } else {
                          setExpandedSeedId(crop.seedId);
                          setBuyQtyInput('1');
                        }
                      }}
                      className={`pixel-slot p-2.5 flex flex-col gap-1.5 cursor-pointer transition-colors ${
                        isLocked
                          ? 'opacity-80 !border-[#475569]'
                          : isExpanded
                            ? '!border-[#38bdf8] !bg-[#0c2644]'
                            : 'hover:!border-[#38bdf8]'
                      }`}
                    >
                      {/* 1. Inner Texture Frame Box with Tier/Level header + Crop Name */}
                      <div
                        data-testid={`vendor-seed-frame-${crop.keyBase}`}
                        className="rounded-[8px] bg-[#061020] border-2 border-[#2b527a] overflow-hidden flex flex-col items-center justify-between"
                      >
                        <div className="w-full px-2.5 py-1 bg-[#081529] border-b border-[#1e3a5f] flex items-center justify-between text-[10px] font-mono-num font-bold">
                          <span className="text-[#96b7d8]">
                            #{crop.tier} · {formatGrowDuration(crop.growthTimeSec)}
                          </span>
                          <span
                            data-testid={`vendor-seed-level-${crop.keyBase}`}
                            className={
                              isLocked
                                ? 'text-[#fbbf24]'
                                : 'text-[#34d399]'
                            }
                          >
                            {isLocked ? `Locked · Lv.${reqCropLevel}` : `Lv.${reqCropLevel}`}
                          </span>
                        </div>
                        <div className="py-1.5 px-4 flex items-center justify-center">
                          <img
                            src={getItemIconUrl(crop.seedId)}
                            alt={cleanCropName}
                            className="w-11 h-11 pixelated object-contain"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="w-full px-2.5 py-1.5 bg-[#0a1d37] border-t border-[#2b527a] text-center">
                          <span
                            data-testid={`vendor-seed-name-${crop.keyBase}`}
                            className="block font-extrabold text-xs sm:text-sm tracking-wide text-[#ffffff] truncate"
                          >
                            {cleanCropName}
                          </span>
                        </div>
                      </div>

                      {/* 2. Unit Seed Cost + Harvest Return Preview */}
                      <div
                        data-testid={`vendor-seed-cost-unit-${crop.keyBase}`}
                        className="px-3 py-1.5 rounded-[7px] bg-[#071122] border border-[#2c537e] flex items-center justify-between gap-2"
                      >
                        <span className="text-[11px] font-bold text-[#96b7d8] truncate">
                          Seed Cost
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-num font-extrabold text-xs sm:text-sm text-[#ecf6ff] shrink-0">
                          <span>{formatHudNumber(unitPrice)}</span>
                          <DigiBitsIcon className="w-4 h-4 shrink-0" />
                        </span>
                      </div>

                      <div className="px-3 py-1 rounded-[6px] bg-[#060f1d] border border-[#1e3a5f] flex items-center justify-between gap-2 text-[10px] font-mono-num text-[#96b7d8]">
                        <span>Yield: {crop.minYield}–{crop.maxYield}×</span>
                        <span className="text-[#6ee7b7]">
                          Sell: {formatHudNumber(crop.sellAlterbits)} DB/ea
                        </span>
                      </div>

                      {/* Purchase Controls when selected */}
                      {isExpanded && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="pt-2 border-t border-[#2c537e]/60 flex items-center gap-2 cursor-default hud-row-expand"
                        >
                          <div className="rounded-[7px] bg-[#060d1b] border border-[#38bdf8]/65 px-2.5 py-1.5 flex items-center justify-center shrink-0">
                            <input
                              type="number"
                              data-testid={`vendor-buy-qty-${crop.keyBase}`}
                              min={1}
                              max={200}
                              value={buyQtyInput}
                              onChange={(e) => setBuyQtyInput(e.target.value)}
                              placeholder="Qty"
                              aria-label="Custom Amount"
                              disabled={isLocked}
                              className="w-12 bg-transparent text-xs font-mono-num font-bold text-[#ecf6ff] text-center focus:outline-none disabled:opacity-50"
                            />
                          </div>

                          <button
                            type="button"
                            data-testid={`vendor-buy-confirm-${crop.keyBase}`}
                            disabled={isLocked}
                            onClick={() => {
                              if (isLocked || isOpeningFrameTickLocked()) return;
                              openingFrameTick();
                              onVendorAction?.({
                                action: 'buy_seed',
                                itemId: crop.seedId,
                                qty: parsedQty,
                                currency: 'digibits',
                              });
                            }}
                            className={`pixel-btn flex-1 min-w-0 !py-1.5 !px-2.5 !text-xs font-mono-num flex items-center justify-between gap-1.5 ${
                              isLocked
                                ? 'opacity-60 cursor-not-allowed !bg-[#1e293b] !border-[#475569] !text-[#cbd5e1]'
                                : 'pixel-btn-emerald'
                            }`}
                          >
                            <span className="font-bold text-xs whitespace-nowrap">
                              {isLocked ? `Need Lv.${reqCropLevel}` : 'Buy For'}
                            </span>
                            <span
                              data-testid={`vendor-buy-total-pill-${crop.keyBase}`}
                              className="px-2 py-0.5 rounded-[5px] bg-[#061812]/85 border border-[#34d399]/60 text-[#ecfdf5] font-mono-num font-bold text-xs inline-flex items-center gap-1 shrink-0"
                            >
                              <span>{formatHudNumber(totalCost)}</span>
                              <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }

        // traderView === 'sell'
        const selectedSlot =
          selectedSellItemId !== null
            ? harvestedCropsInBag.find((s) => s.itemId === selectedSellItemId) ?? null
            : null;
        const selectedDef = selectedSlot ? getItemDef(selectedSlot.itemId) : undefined;

        const cartEntries = harvestedCropsInBag
          .map((slot) => {
            const cartQty = Math.min(slot.qty, Math.max(0, Math.floor(sellCart[slot.itemId] ?? 0)));
            if (cartQty <= 0) return null;
            const def = getItemDef(slot.itemId);
            const unitDb = def?.cropSellAlterbits ?? 2;
            return {
              itemId: slot.itemId,
              name: def?.name ?? 'Crop',
              qty: cartQty,
              unitDb,
              lineDb: cartQty * unitDb,
            };
          })
          .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

        const totalCartDb = cartEntries.reduce((sum, item) => sum + item.lineDb, 0);

        return (
          <div
            data-testid="greens-vendor-panel"
            className="pt-1 flex-1 min-h-0 overflow-y-auto flex flex-col gap-3"
          >
            {/* Inventory-Shaped Grid of Sellable Player Items Only */}
            <div className="hud-subpanel p-3 sm:p-4 flex flex-col gap-2.5">
              {harvestedCropsInBag.length === 0 ? (
                <div className="py-6 text-center text-xs sm:text-sm text-[#96b7d8]">
                  No sellable crops in inventory.
                </div>
              ) : (
                <div
                  data-testid="trader-sell-inventory-grid"
                  className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2"
                >
                  {harvestedCropsInBag.map((slot) => {
                    const def = getItemDef(slot.itemId);
                    const inCartQty = Math.min(
                      slot.qty,
                      Math.max(0, Math.floor(sellCart[slot.itemId] ?? 0))
                    );
                    const isSelected = selectedSellItemId === slot.itemId;
                    return (
                      <button
                        key={slot.itemId}
                        type="button"
                        data-testid={`trader-sell-slot-${slot.itemId}`}
                        onClick={() => {
                          if (isOpeningFrameTickLocked()) return;
                          openingFrameTick();
                          setSelectedSellItemId(slot.itemId);
                          setSellPromptMode('choice');
                          setSellCustomInput(String(inCartQty > 0 ? inCartQty : slot.qty));
                        }}
                        className={`pixel-slot aspect-square relative p-2 flex items-center justify-center cursor-pointer transition-colors ${
                          isSelected
                            ? '!border-[#38bdf8] ring-2 ring-[#38bdf8]/40 !bg-[#0c3559]'
                            : inCartQty > 0
                              ? '!border-[#34d399] !bg-[#052e16]/75'
                              : 'hover:!border-[#38bdf8]'
                        }`}
                      >
                        <img
                          src={getItemIconUrl(slot.itemId)}
                          alt={def?.name ?? 'Crop'}
                          className="w-8 h-8 sm:w-10 sm:h-10 pixelated object-contain"
                          referrerPolicy="no-referrer"
                        />
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-full bg-[#060d1b]/95 border border-[#2c537e] text-[#ecf6ff] text-[10px] font-mono-num font-bold leading-tight">
                          {formatHudNumber(slot.qty)}X
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Prompt when a sellable inventory slot is clicked: Sell All vs Custom Amount */}
              {selectedSlot && (
                <div
                  data-testid="trader-sell-item-prompt"
                  className="pt-1.5 border-t border-[#2c537e]/60 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[#ecf6ff] truncate">
                      {selectedDef?.name ?? 'Crop'}
                    </span>
                    <span className="font-mono-num text-[10px] text-[#96b7d8]">
                      Owned: {formatHudNumber(selectedSlot.qty)}
                    </span>
                  </div>
                  {sellPromptMode === 'choice' ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="trader-sell-all-choice"
                        onClick={() => {
                          if (isOpeningFrameTickLocked()) return;
                          openingFrameTick();
                          setSellCart((prev) => ({
                            ...prev,
                            [selectedSlot.itemId]: selectedSlot.qty,
                          }));
                          setSelectedSellItemId(null);
                        }}
                        className="pixel-btn pixel-btn-emerald !py-1 !text-[10px]"
                      >
                        Sell All
                      </button>
                      <button
                        type="button"
                        data-testid="trader-sell-custom-choice"
                        onClick={() => {
                          if (isOpeningFrameTickLocked()) return;
                          openingFrameTick();
                          setSellPromptMode('custom');
                          setSellCustomInput('1');
                        }}
                        className="pixel-btn !py-1 !text-[10px]"
                      >
                        Custom Amount
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const clamped = Math.max(
                          1,
                          Math.min(
                            selectedSlot.qty,
                            Math.floor(Number(sellCustomInput) || 1)
                          )
                        );
                        setSellCart((prev) => ({
                          ...prev,
                          [selectedSlot.itemId]: clamped,
                        }));
                        setSelectedSellItemId(null);
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="number"
                        data-testid="trader-sell-custom-input"
                        min={1}
                        max={selectedSlot.qty}
                        value={sellCustomInput}
                        onChange={(e) => setSellCustomInput(e.target.value)}
                        className="hud-input flex-1 min-w-0 px-2 py-1 text-xs font-mono-num text-center"
                      />
                      <button
                        type="submit"
                        data-testid="trader-sell-custom-confirm"
                        className="pixel-btn pixel-btn-emerald !px-2.5 !py-1 !text-[10px]"
                      >
                        Add
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            {/* Selling Cart & Total Order Calculation */}
            <div
              data-testid="trader-selling-cart"
              className="hud-subpanel p-2 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#ecf6ff]">Selling Cart</span>
                <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[#6ee7b7]">
                  <span>{formatHudNumber(totalCartDb)}</span>
                  <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>

              {cartEntries.length === 0 ? (
                <span className="text-[10px] text-[#96b7d8]">
                  Click a crop above to add it to your selling cart.
                </span>
              ) : (
                <>
                  <div className="flex flex-col gap-1 max-h-32 overflow-y-auto pr-0.5">
                    {cartEntries.map((entry) => (
                      <div
                        key={entry.itemId}
                        className="pixel-slot px-2 py-1 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <img
                            src={getItemIconUrl(entry.itemId)}
                            alt={entry.name}
                            className="w-4 h-4 pixelated shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <span className="font-bold text-[#ecf6ff] truncate">
                            {entry.name}
                          </span>
                          <span className="font-mono-num font-bold text-[#fde68a] shrink-0">
                            ×{formatHudNumber(entry.qty)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="inline-flex items-center gap-0.5 font-mono-num font-bold text-[#6ee7b7]">
                            <span>{formatHudNumber(entry.lineDb)}</span>
                            <DigiBitsIcon className="w-3 h-3 shrink-0" />
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${entry.name} from cart`}
                            onClick={() =>
                              setSellCart((prev) => {
                                const next = { ...prev };
                                delete next[entry.itemId];
                                return next;
                              })
                            }
                            className="text-[10px] font-bold text-[#fca5a5] hover:text-[#fecaca] cursor-pointer px-0.5"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    data-testid="vendor-sell-cart-submit"
                    onClick={() => {
                      if (isOpeningFrameTickLocked()) return;
                      openingFrameTick();
                      onVendorAction?.({
                        action: 'sell_cart',
                        cart: cartEntries.map((c) => ({
                          itemId: c.itemId,
                          qty: c.qty,
                        })),
                      });
                      setSellCart({});
                      setSelectedSellItemId(null);
                    }}
                    className="pixel-btn pixel-btn-gold w-full !py-1 !px-2.5 !text-[11px] font-mono-num flex items-center justify-between gap-1.5"
                  >
                    <span className="font-bold">Sell Cart</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#2a1804]/85 border border-[#f5b942]/65 text-[#fef3c7] font-mono-num font-bold text-[10px] inline-flex items-center gap-1">
                      <span>+{formatHudNumber(totalCartDb)}</span>
                      <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Personal Vending Machine Panel */}
      {inspectInfo.vendingMachine && (
        <div className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#5eead4]">Vending Shop</span>
            <span className="text-[11px] text-[#96b7d8]">
              By {inspectInfo.vendingMachine.ownerName}
            </span>
          </div>

          {inspectInfo.vendingMachine.stockItemId > 0 && inspectInfo.vendingMachine.stockQty > 0 ? (
            <div className="pixel-slot flex items-center justify-between p-2">
              <div className="flex items-center gap-2">
                <img
                  src={getItemIconUrl(inspectInfo.vendingMachine.stockItemId)}
                  alt="Stock"
                  className="w-7 h-7 pixelated"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <div className="font-bold text-[#ecf6ff]">
                    {getItemDef(inspectInfo.vendingMachine.stockItemId)?.name} (×
                    {formatHudNumber(inspectInfo.vendingMachine.stockQty)} left)
                  </div>
                  <div className="text-[11px] text-[#fde68a] font-semibold">
                    Price: {formatHudNumber(inspectInfo.vendingMachine.priceQty)}×{' '}
                    {getItemDef(inspectInfo.vendingMachine.priceItemId)?.name}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  dispatchTileAction('buy_vending', inspectInfo.tx, inspectInfo.ty, {
                    units: 1,
                    txId: makeTxId(),
                  })
                }
                className="pixel-btn pixel-btn-emerald !px-2.5 !py-1 !text-[10px]"
              >
                Buy 1
              </button>
            </div>
          ) : (
            <div className="pixel-slot text-[11px] text-[#96b7d8] p-2">
              This Vending Machine is currently out of stock.
            </div>
          )}

          {(inspectInfo.vendingMachine.ownerId === playerId || isAdminBypass) && (
            <div className="flex flex-col gap-1.5 border-t border-[#2c537e]/60 pt-2">
              <span className="text-[11px] font-bold text-[#fde68a]">Owner Management</span>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={vmItemId}
                  onChange={(e) => setVmItemId(Number(e.target.value))}
                  className="hud-input px-1.5 py-1 text-[11px]"
                >
                  {tradeablesInBag.map((s, idx) => (
                    <option key={s.rodInstanceId ?? `${s.itemId}-${idx}`} value={s.itemId}>
                      {getItemDef(s.itemId)?.name} ({formatHudNumber(s.qty)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={vmStockQty}
                  onChange={(e) => setVmStockQty(Math.max(1, Number(e.target.value)))}
                  placeholder="Qty to stock"
                  className="hud-input px-2 py-1 text-[11px] font-mono-num"
                />
                <select
                  value={vmPriceItemId}
                  onChange={(e) => setVmPriceItemId(Number(e.target.value))}
                  className="hud-input px-1.5 py-1 text-[11px]"
                >
                  <option value={ITEM_IDS.GP_RED_BRICKS}>Price in: Red Bricks</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={vmPriceQty}
                  onChange={(e) => setVmPriceQty(Math.max(1, Number(e.target.value)))}
                  placeholder="Price per 1"
                  className="hud-input px-2 py-1 text-[11px] font-mono-num"
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    dispatchTileAction('vending', inspectInfo.tx, inspectInfo.ty, {
                      action: 'stock',
                      stockItemId: vmItemId,
                      stockQty: vmStockQty,
                      priceItemId: vmPriceItemId,
                      priceQty: vmPriceQty,
                    })
                  }
                  className="pixel-btn flex-1 !py-1 !text-[10px]"
                >
                  Stock Machine
                </button>
                {(inspectInfo.vendingMachine.stockQty > 0 ||
                  inspectInfo.vendingMachine.earningsQty > 0) && (
                  <button
                    type="button"
                    onClick={() =>
                      dispatchTileAction('vending', inspectInfo.tx, inspectInfo.ty, {
                        action: 'withdraw',
                      })
                    }
                    className="pixel-btn pixel-btn-gold flex-1 !py-1 !text-[10px]"
                  >
                    Withdraw ({formatHudNumber(inspectInfo.vendingMachine.earningsQty)} earned)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Signboard Editor (authorized users only) */}
      {inspectInfo.signText !== undefined && inspectInfo.signText !== null && inspectInfo.canEditSign !== false && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            dispatchTileAction('sign', inspectInfo.tx, inspectInfo.ty, { text: signDraft });
          }}
          className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-1.5"
        >
          <span className="text-[11px] font-bold text-[#fde68a]">Signboard Message</span>
          <div className="flex gap-1.5">
            <input
              type="text"
              maxLength={80}
              value={signDraft}
              onChange={(e) => setSignDraft(e.target.value)}
              placeholder="Write message on sign..."
              className="hud-input flex-1 px-2 py-1 text-xs"
            />
            <button
              type="submit"
              className="pixel-btn pixel-btn-emerald !px-2.5 !py-1 !text-[10px]"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* Stone Furnace Panel */}
      {inspectInfo.furnace && (
        <Suspense fallback={<HudLazyFallback label="Loading Furnace..." />}>
          <FurnacePanel
            furnace={inspectInfo.furnace}
            inventory={inventory}
            onCraft={(recipeId) =>
              dispatchTileAction('furnace', inspectInfo.tx, inspectInfo.ty, {
                action: 'craft',
                recipeId,
              })
            }
            onCollect={() =>
              dispatchTileAction('furnace', inspectInfo.tx, inspectInfo.ty, {
                action: 'collect',
              })
            }
          />
        </Suspense>
      )}

      {/* Ore Crusher Panel */}
      {inspectInfo.oreCrusher && (
        <Suspense fallback={<HudLazyFallback label="Loading Ore Crusher..." />}>
          <OreCrusherPanel
            oreCrusher={inspectInfo.oreCrusher}
            inventory={inventory}
            onCrush={(recipeId, batchQty) =>
              dispatchTileAction('ore_crusher', inspectInfo.tx, inspectInfo.ty, {
                action: 'crush',
                recipeId,
                batchQty,
              })
            }
            onCollect={() =>
              dispatchTileAction('ore_crusher', inspectInfo.tx, inspectInfo.ty, {
                action: 'collect',
              })
            }
          />
        </Suspense>
      )}

      {/* BFG Auto-Collector Panel */}
      {inspectInfo.bfgCollector && (
        <Suspense fallback={<HudLazyFallback label="Loading Collector..." />}>
          <BfgPanel
            bfg={inspectInfo.bfgCollector}
            canManage={
              inspectInfo.bfgCollector.ownerId === playerId ||
              inspectInfo.worldLock?.ownerId === playerId ||
              isAdminBypass
            }
            onToggle={() =>
              dispatchTileAction('bfg', inspectInfo.tx, inspectInfo.ty, { action: 'toggle' })
            }
            onWithdraw={() =>
              dispatchTileAction('bfg', inspectInfo.tx, inspectInfo.ty, {
                action: 'withdraw',
              })
            }
          />
        </Suspense>
      )}

      {/* Matteragen Engine Panel (Claim via Interact UI + -5% time/upgrade) */}
      {inspectInfo.matteragenEngine && (() => {
        const eng = inspectInfo.matteragenEngine;
        const engDef = getItemDef(eng.typeId);
        const branch = getMatteragenBranch(eng.typeId);
        const intervalMs = getEffectiveMatteragenIntervalMs(eng.typeId, eng.level);
        const elapsedMs = Math.max(0, nowMs - (eng.lastHarvestMs || eng.placedAtMs || nowMs));
        const remSec = Math.max(0, Math.ceil((intervalMs - elapsedMs) / 1000));
        const remMin = Math.floor(remSec / 60);
        const remS = remSec % 60;
        const pct = Math.min(100, Math.round((elapsedMs / Math.max(1, intervalMs)) * 100));
        const nextCost = MATTERAGEN_UPGRADE_COSTS[eng.level];
        const isEngInactive = eng.active === false;
        const canManageGen = Boolean(
          isAdminBypass ||
            worldOwnerId === playerId ||
            !worldOwnerId
        );
        return (
          <div
            data-testid="matteragen-panel"
            className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[10px] text-[#38bdf8]">
                {engDef?.name ?? 'Matteragen Engine'}
              </span>
              <span className="px-1.5 py-0.5 rounded-[6px] bg-[#3b2506]/80 border border-[#f5b942]/60 text-[10px] font-mono-num font-bold text-[#fde68a]">
                LV. {eng.level}/5
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#96b7d8]">
              <span className="uppercase font-bold text-[#ecf6ff]">{branch}</span>
              <span
                className={`font-mono-num font-bold ${
                  isEngInactive
                    ? 'text-[#fca5a5]'
                    : eng.isReady
                      ? 'text-[#6ee7b7]'
                      : 'text-[#38bdf8]'
                }`}
              >
                {isEngInactive ? 'INACTIVE' : eng.isReady ? 'DONE / READY' : 'IN PROGRESS'}
              </span>
            </div>
            {isEngInactive ? (
              <div className="rounded-[8px] bg-[#1e1b2e]/85 border border-[#64748b]/60 p-2 text-[11px] text-[#cbd5e1]">
                Chamber Inactive &amp; Hollow — Power ON to start particle beaming.
              </div>
            ) : eng.isReady ? (
              <div className="rounded-[8px] bg-[#052e16]/80 border border-[#34d399]/70 p-2 flex flex-col gap-1.5">
                <span className="font-pixel text-[10px] text-[#6ee7b7]">
                  READY! PUNCH GENERATOR TO COLLECT!
                </span>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-num text-[#6ee7b7]">
                  {(eng.storedDrops ?? []).map((d, idx) => (
                    <span
                      key={idx}
                      className="flex items-center gap-1 rounded-[6px] bg-[#071122] px-1.5 py-0.5 border border-[#34d399]/60 text-[#ecf6ff]"
                    >
                      <img
                        src={getItemIconUrl(d.itemId)}
                        alt={getItemDef(d.itemId)?.name ?? 'Block'}
                        className="w-4 h-4 pixelated"
                        referrerPolicy="no-referrer"
                      />
                      <span>
                        {d.count}× {getItemDef(d.itemId)?.name ?? `#${d.itemId}`}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="hud-subpanel p-2 flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#96b7d8]">Generating</span>
                  <span className="font-mono-num font-bold text-[#38bdf8]">
                    {remMin}m {String(remS).padStart(2, '0')}s
                  </span>
                </div>
                <div className="h-2 rounded-[6px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
                  <div className="h-full rounded-[4px] bg-[#38bdf8] transition-[width]" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )}
            {canManageGen && (
              <button
                type="button"
                data-testid="matteragen-power-toggle"
                onClick={() =>
                  dispatchTileAction('toggle_generator', inspectInfo.tx, inspectInfo.ty, {
                    generatorKind: 'matteragen',
                    active: isEngInactive,
                  })
                }
                className={`pixel-btn w-full !py-1.5 !text-[10px] ${
                  isEngInactive ? 'pixel-btn-emerald' : 'pixel-btn-primary'
                }`}
              >
                {isEngInactive ? 'Power ON (Start Synthesis)' : 'Switch to Inactive Standby'}
              </button>
            )}
            <div className="flex items-center justify-between text-[10px] rounded-[8px] bg-[#0a2540]/85 border border-[#38bdf8]/45 px-2 py-1">
              <span className="text-[#cbdcf0] font-semibold">Core Tokens</span>
              <span className="font-mono-num font-bold text-[#7dd3fc]">
                {formatHudNumber(worldCoreTokens)}
              </span>
            </div>
            {eng.level < 5 && nextCost ? (
              <button
                type="button"
                data-testid="upgrade-matteragen-btn"
                disabled={worldCoreTokens < nextCost}
                onClick={() =>
                  dispatchTileAction('upgrade_matteragen', inspectInfo.tx, inspectInfo.ty, {})
                }
                className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !text-[10px]"
              >
                Upgrade LV. {eng.level + 1} ({formatHudNumber(nextCost)} Tokens)
              </button>
            ) : (
              <span className="text-center font-pixel text-[9px] text-[#fde68a]">
                MAX LV. 5
              </span>
            )}
          </div>
        );
      })()}

      {/* ATM Machine Panel */}
      {inspectInfo.atmMachine && (
        <Suspense fallback={<HudLazyFallback label="Loading ATM..." />}>
          <AtmPanel
            atm={inspectInfo.atmMachine}
            nowMs={nowMs}
            canManage={Boolean(isAdminBypass || worldOwnerId === playerId || !worldOwnerId)}
            onToggleActive={(active) =>
              dispatchTileAction('toggle_generator', inspectInfo.tx, inspectInfo.ty, {
                generatorKind: 'atm',
                active,
              })
            }
          />
        </Suspense>
      )}

      {/* Vaultbox Player Storage Panel (Lv.7 WorldCore Background Upgrade, max 6 slots) */}
      {inspectInfo.vaultbox && (
        <Suspense fallback={<HudLazyFallback label="Loading Vaultbox..." />}>
          <VaultboxPanel
            vaultbox={inspectInfo.vaultbox}
            worldOwnerId={worldOwnerId ?? inspectInfo.worldLock?.ownerId ?? null}
            playerId={playerId}
            isAdminBypass={isAdminBypass}
            inventory={inventory}
            onDeposit={(itemId, qty, slotIndex, invIndex, rodInstanceId, fishInstanceId) =>
              dispatchTileAction('vaultbox', inspectInfo.tx, inspectInfo.ty, {
                action: 'deposit',
                itemId,
                qty,
                slotIndex,
                invIndex,
                rodInstanceId,
                fishInstanceId,
              })
            }
            onWithdraw={(slotIndex, qty) =>
              dispatchTileAction('vaultbox', inspectInfo.tx, inspectInfo.ty, {
                action: 'withdraw',
                slotIndex,
                qty,
              })
            }
          />
        </Suspense>
      )}

      {/* Scenic Modulator Panel */}
      {inspectInfo.isScenicModulator && (
        <ScenicModulatorModal
          currentTheme={inspectInfo.sceneryTheme ?? 'baseline'}
          inventory={inventory}
          preselectedOrbItemId={inspectInfo.preselectedOrbItemId}
          onApplyOrb={(orbItemId) =>
            dispatchTileAction('shifter_orb', inspectInfo.tx, inspectInfo.ty, {
              orbItemId,
            })
          }
        />
      )}

      {/* Display Block Panel */}
      {inspectInfo.displayBlock && (
        <DisplayBlockModal
          displayBlock={inspectInfo.displayBlock}
          worldOwnerId={worldOwnerId ?? inspectInfo.worldLock?.ownerId ?? null}
          playerId={playerId}
          isAdminBypass={isAdminBypass}
          inventory={inventory}
          onStore={(opts) =>
            dispatchTileAction('display_block', inspectInfo.tx, inspectInfo.ty, {
              action: 'store',
              ...opts,
            })
          }
          onWithdraw={() =>
            dispatchTileAction('display_block', inspectInfo.tx, inspectInfo.ty, {
              action: 'withdraw',
            })
          }
        />
      )}

      {/* Guestbook Panel */}
      {inspectInfo.guestbook && (
        <GuestbookModal
          guestbook={inspectInfo.guestbook}
          worldOwnerId={worldOwnerId ?? inspectInfo.worldLock?.ownerId ?? null}
          playerId={playerId}
          isAdminBypass={isAdminBypass}
          onPost={(message) =>
            dispatchTileAction('guestbook', inspectInfo.tx, inspectInfo.ty, {
              action: 'post',
              message,
            })
          }
          onEditTitle={(title) =>
            dispatchTileAction('guestbook', inspectInfo.tx, inspectInfo.ty, {
              action: 'edit_title',
              title,
            })
          }
          onDeleteEntry={(entryId) =>
            dispatchTileAction('guestbook', inspectInfo.tx, inspectInfo.ty, {
              action: 'delete_entry',
              entryId,
            })
          }
          onWipe={() =>
            dispatchTileAction('guestbook', inspectInfo.tx, inspectInfo.ty, {
              action: 'wipe',
            })
          }
        />
      )}

      {/* Endless Fish Archive Panel */}
      {inspectInfo.fishArchive && (
        <FishArchiveModal
          fishArchive={inspectInfo.fishArchive}
          worldOwnerId={worldOwnerId ?? inspectInfo.worldLock?.ownerId ?? null}
          playerId={playerId}
          isAdminBypass={isAdminBypass}
          inventory={inventory}
          onDeposit={(opts) =>
            dispatchTileAction('fish_archive', inspectInfo.tx, inspectInfo.ty, {
              action: 'deposit',
              ...opts,
            })
          }
          onDepositAll={() =>
            dispatchTileAction('fish_archive', inspectInfo.tx, inspectInfo.ty, {
              action: 'deposit_all',
            })
          }
          onWithdraw={(fishInstanceId) =>
            dispatchTileAction('fish_archive', inspectInfo.tx, inspectInfo.ty, {
              action: 'withdraw',
              fishInstanceId,
            })
          }
        />
      )}

      {/* Mannequin Panel */}
      {inspectInfo.mannequin && (
        <MannequinModal
          mannequin={inspectInfo.mannequin}
          worldOwnerId={worldOwnerId ?? inspectInfo.worldLock?.ownerId ?? null}
          playerId={playerId}
          isAdminBypass={isAdminBypass}
          inventory={inventory}
          onConfigure={(opts) =>
            dispatchTileAction('mannequin', inspectInfo.tx, inspectInfo.ty, {
              ...opts,
            })
          }
          onClose={onDismissInspect}
        />
      )}

      {/* Global Exchange Terminal Quick Launch */}
      {inspectInfo.isExchangeTerminal && (
        <div className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-1.5">
          <span className="text-[11px] text-[#96b7d8]">
            Trade World Lock bundles cross-world via the Global Exchange.
          </span>
          <button
            type="button"
            onClick={onOpenExchange}
            className="pixel-btn pixel-btn-gold !text-[11px]"
          >
            Open Global Exchange
          </button>
        </div>
      )}
    </div>
  );

  if (isNpcMenu) {
    return (
      <div
        onClick={onDismissInspect}
        className="fixed inset-0 z-50 bg-[#020612]/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 pointer-events-auto hud-backdrop-enter"
      >
        {modalBody}
      </div>
    );
  }

  return modalBody;
};

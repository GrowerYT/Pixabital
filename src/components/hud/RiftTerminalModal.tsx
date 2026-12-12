import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  KeyRound,
  Lock,
  Sparkles,
  Store,
  Timer,
} from 'lucide-react';
import { getItemDef, ITEM_IDS } from '../../game/catalog.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import {
  canEnterRiftWithKey,
  canPurchaseRiftKey,
  canPurchaseRiftPermit,
  getRiftTierConfig,
  getRiftUnlockStatus,
  RIFT_TIER_CONFIGS,
  type RiftTier,
} from '../../game/rifts.ts';
import { PixobyteIcon } from '../PixobyteIcon.tsx';
import { RedGemIcon } from '../RedGemIcon.tsx';
import { WindowCloseButton } from '../WindowCloseButton.tsx';

export interface RiftTerminalModalProps {
  gems: number;
  pixobytes: number;
  inventory: InventorySlot[];
  riftCompletions: Record<number, number>;
  riftPermits: Record<number, boolean>;
  isAdminBypass?: boolean;
  onRiftAction: (action: 'buy_permit' | 'buy_key' | 'enter_rift', tier: RiftTier) => void;
  onClose: () => void;
}

const TIER_ACCENTS: Record<
  RiftTier,
  { border: string; bg: string; text: string; ringHex: string; badgeBg: string }
> = {
  1: {
    border: 'border-[#38bdf8]/65',
    bg: 'bg-[#071f36]/90',
    text: 'text-[#7dd3fc]',
    ringHex: '#38bdf8',
    badgeBg: 'bg-[#0b3154]',
  },
  2: {
    border: 'border-[#34d399]/65',
    bg: 'bg-[#06271d]/90',
    text: 'text-[#6ee7b7]',
    ringHex: '#34d399',
    badgeBg: 'bg-[#0b3b2c]',
  },
  3: {
    border: 'border-[#a78bfa]/70',
    bg: 'bg-[#1a1338]/90',
    text: 'text-[#c4b5fd]',
    ringHex: '#a78bfa',
    badgeBg: 'bg-[#2a1f56]',
  },
  4: {
    border: 'border-[#f472b6]/70',
    bg: 'bg-[#2b1026]/90',
    text: 'text-[#f9a8d4]',
    ringHex: '#f472b6',
    badgeBg: 'bg-[#43193b]',
  },
  5: {
    border: 'border-[#fbbf24]/80',
    bg: 'bg-[#2a1c07]/90',
    text: 'text-[#fde68a]',
    ringHex: '#fbbf24',
    badgeBg: 'bg-[#452d0a]',
  },
};

export const RiftTerminalModal: React.FC<RiftTerminalModalProps> = ({
  gems,
  pixobytes,
  inventory,
  riftCompletions,
  riftPermits,
  isAdminBypass = false,
  onRiftAction,
  onClose,
}) => {
  const [view, setView] = useState<'menu' | 'store' | 'insert'>('menu');
  const [expandedTier, setExpandedTier] = useState<RiftTier | null>(1);
  const [selectedInsertTier, setSelectedInsertTier] = useState<RiftTier>(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const getKeyQty = (itemId: number): number =>
    inventory.filter((s) => s.itemId === itemId).reduce((sum, s) => sum + s.qty, 0);

  const insertCfg = getRiftTierConfig(selectedInsertTier);
  const insertOwnedQty = getKeyQty(insertCfg.keyItemId);
  const insertStatus = getRiftUnlockStatus(selectedInsertTier, riftCompletions, riftPermits);
  const insertCheck = canEnterRiftWithKey(
    selectedInsertTier,
    riftCompletions,
    riftPermits,
    insertOwnedQty,
    isAdminBypass
  );
  const insertAccent = TIER_ACCENTS[selectedInsertTier];

  const modalSizeClass =
    view === 'menu'
      ? 'max-w-[680px] max-h-[min(80dvh,540px)]'
      : view === 'insert'
        ? 'max-w-[780px] max-h-[min(84dvh,640px)]'
        : 'max-w-[840px] max-h-[min(84dvh,660px)]';

  return (
    <div
      data-testid="rift-terminal-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#020612]/65 backdrop-blur-[3px] flex items-center justify-center p-2.5 sm:p-5 pointer-events-auto"
    >
      <div
        data-testid="rift-terminal-modal"
        onClick={(e) => e.stopPropagation()}
        className={`alteria-window relative w-full ${modalSizeClass} z-50 flex flex-col overflow-hidden shadow-[0_22px_56px_rgba(2,6,23,0.92)] border-2 border-[#38bdf8]/70 transition-[max-width,max-height] duration-250 ease-out`}
      >
        {/* Top Terminal Header */}
        <div className="alteria-window-header px-4 py-3 border-b border-[#38bdf8]/45 flex items-center justify-between gap-3 shrink-0 bg-[#071528]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-[10px] bg-[#040d1b] border-2 border-[#38bdf8]/60 flex items-center justify-center shrink-0">
              <img
                src={getItemIconUrl(ITEM_IDS.RIFT_TERMINAL_NPC)}
                alt="Rift Gate Terminal"
                className="w-9 h-9 pixelated object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <div className="font-pixel text-sm sm:text-base text-[#ecf6ff] tracking-wide truncate">
                RIFT GATE TERMINAL
              </div>
              <div className="text-[11px] sm:text-xs text-[#96b7d8] truncate">
                Hollow Dimensional Portal · Circular Keyslot Pedestal
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#040c18] border border-[#38bdf8]/45">
              <PixobyteIcon className="w-4 h-4 shrink-0" />
              <span className="font-mono-num text-xs font-bold text-[#7dd3fc]">
                {formatHudNumber(pixobytes)}
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#040c18] border border-[#f87171]/45">
              <RedGemIcon className="w-4 h-4 shrink-0" />
              <span className="font-mono-num text-xs font-bold text-[#fca5a5]">
                {formatHudNumber(gems)}
              </span>
            </div>
            <WindowCloseButton
              size="md"
              testId="rift-terminal-close"
              ariaLabel="Close Rift Gate Terminal"
              onClick={onClose}
            />
          </div>
        </div>

        {/* Navigation Sub-Bar */}
        <div className="px-4 py-2 bg-[#050f1e] border-b border-[#1d3b5c] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="rift-tab-menu"
              onClick={() => setView('menu')}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                view === 'menu'
                  ? 'bg-[#0e3257] border-[#38bdf8] text-[#ecf6ff]'
                  : 'bg-[#071528] border-[#1f3b5c] text-[#96b7d8] hover:border-[#38bdf8]/60'
              }`}
            >
              Terminal Menu
            </button>
            <button
              type="button"
              data-testid="rift-tab-store"
              onClick={() => setView('store')}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                view === 'store'
                  ? 'bg-[#0e3257] border-[#38bdf8] text-[#ecf6ff]'
                  : 'bg-[#071528] border-[#1f3b5c] text-[#96b7d8] hover:border-[#38bdf8]/60'
              }`}
            >
              Take me to your Store
            </button>
            <button
              type="button"
              data-testid="rift-tab-insert"
              onClick={() => setView('insert')}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                view === 'insert'
                  ? 'bg-[#2a1a4e] border-[#a78bfa] text-[#ecf6ff]'
                  : 'bg-[#071528] border-[#1f3b5c] text-[#96b7d8] hover:border-[#a78bfa]/60'
              }`}
            >
              Insert Key &amp; Enter Rift
            </button>
          </div>
          <div className="flex sm:hidden items-center gap-2 text-[11px] font-mono-num">
            <span className="inline-flex items-center gap-1 text-[#7dd3fc] font-bold">
              <PixobyteIcon className="w-3.5 h-3.5" />
              {formatHudNumber(pixobytes)}
            </span>
            <span className="inline-flex items-center gap-1 text-[#fca5a5] font-bold">
              <RedGemIcon className="w-3.5 h-3.5" />
              {formatHudNumber(gems)}
            </span>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
          {view === 'menu' && (
            <div className="max-w-4xl mx-auto h-full flex flex-col justify-center gap-5">
              <div className="text-center space-y-1.5">
                <div className="font-pixel text-base sm:text-xl text-[#7dd3fc]">
                  SELECT TERMINAL OPERATION
                </div>
                <p className="text-xs sm:text-sm text-[#96b7d8] max-w-xl mx-auto">
                  Acquire dimensional Rift Keys using Pixobytes, authorize higher-tier Permits as you master each Rift, or insert a Key into the circular keyslot to open a temporary 50×50 Ore Rift.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {/* Option 1: Take me to your Store */}
                <button
                  type="button"
                  data-testid="rift-option-store"
                  onClick={() => setView('store')}
                  className="group text-left rounded-[14px] border-2 border-[#38bdf8]/65 bg-gradient-to-b from-[#0b2340] to-[#061224] hover:border-[#7dd3fc] hover:from-[#103056] p-5 sm:p-6 flex flex-col gap-4 transition-all cursor-pointer shadow-[0_12px_32px_rgba(3,12,28,0.65)]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-[12px] bg-[#082c4f] border-2 border-[#38bdf8]/75 flex items-center justify-center">
                      <Store className="w-6 h-6 text-[#38bdf8]" />
                    </div>
                    <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-[6px] bg-[#06182c] border border-[#38bdf8]/45 text-[#7dd3fc]">
                      T-1 to T-5 Keys
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-pixel text-base sm:text-lg text-[#ecf6ff] group-hover:text-[#7dd3fc] transition-colors">
                      Take me to your Store
                    </div>
                    <p className="text-xs sm:text-sm text-[#96b7d8] leading-relaxed">
                      Browse all 5 Rift Key tiers, inspect unlock progression &amp; one-time Permits, and purchase Keys with Pixobytes.
                    </p>
                  </div>
                  <div className="mt-auto pt-3 border-t border-[#1e4268] flex items-center justify-between text-xs font-bold text-[#38bdf8]">
                    <span>Open Rift Key Store</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </button>

                {/* Option 2: Insert Key & Enter Rift */}
                <button
                  type="button"
                  data-testid="rift-option-insert"
                  onClick={() => setView('insert')}
                  className="group text-left rounded-[14px] border-2 border-[#a78bfa]/70 bg-gradient-to-b from-[#1c133b] to-[#0a081b] hover:border-[#c4b5fd] hover:from-[#261a4f] p-5 sm:p-6 flex flex-col gap-4 transition-all cursor-pointer shadow-[0_12px_32px_rgba(12,6,34,0.65)]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-[12px] bg-[#2a1a52] border-2 border-[#a78bfa]/75 flex items-center justify-center">
                      <KeyRound className="w-6 h-6 text-[#c4b5fd]" />
                    </div>
                    <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-[6px] bg-[#160f30] border border-[#a78bfa]/45 text-[#c4b5fd]">
                      50×50 Ephemeral Realm
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-pixel text-base sm:text-lg text-[#ecf6ff] group-hover:text-[#c4b5fd] transition-colors">
                      Insert Key &amp; Enter Rift
                    </div>
                    <p className="text-xs sm:text-sm text-[#b9aedb] leading-relaxed">
                      Slot a Rift Key into the pedestal to materialize a temporary 50×50 mining dimension packed with rare Ore Chunks. Wiped on exit.
                    </p>
                  </div>
                  <div className="mt-auto pt-3 border-t border-[#3b2969] flex items-center justify-between text-xs font-bold text-[#c4b5fd]">
                    <span>Open Circular Keyslot</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </button>
              </div>
            </div>
          )}

          {view === 'store' && (
            <div className="max-w-4xl mx-auto flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div>
                  <div className="font-pixel text-sm sm:text-base text-[#ecf6ff]">
                    RIFT KEY REQUISITION STORE
                  </div>
                  <div className="text-xs text-[#96b7d8]">
                    Select a key below to expand its progression requirements, ore table, and purchase options.
                  </div>
                </div>
                <div className="text-xs font-mono-num text-[#96b7d8]">
                  Completions:{' '}
                  {[1, 2, 3, 4, 5].map((t) => (
                    <span key={t} className="mr-2 text-[#ecf6ff] font-bold">
                      T{t}:{riftCompletions[t] ?? 0}
                    </span>
                  ))}
                </div>
              </div>

              {/* Vertical Top-to-Bottom 5 Key List */}
              <div data-testid="rift-store-key-list" className="flex flex-col gap-2.5">
                {RIFT_TIER_CONFIGS.map((cfg) => {
                  const isExpanded = expandedTier === cfg.tier;
                  const status = getRiftUnlockStatus(cfg.tier, riftCompletions, riftPermits);
                  const permitCheck = canPurchaseRiftPermit(
                    cfg.tier,
                    riftCompletions,
                    riftPermits,
                    gems
                  );
                  const keyCheck = canPurchaseRiftKey(
                    cfg.tier,
                    riftCompletions,
                    riftPermits,
                    pixobytes
                  );
                  const ownedQty = getKeyQty(cfg.keyItemId);
                  const accent = TIER_ACCENTS[cfg.tier];
                  const completionPct =
                    status.requiredPrevCompletions > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (status.prevCompletions / status.requiredPrevCompletions) * 100
                          )
                        )
                      : 100;

                  return (
                    <div
                      key={cfg.tier}
                      data-testid={`rift-store-row-T${cfg.tier}`}
                      className={`rounded-[12px] border-2 overflow-hidden transition-colors ${
                        isExpanded
                          ? `${accent.border} ${accent.bg}`
                          : 'border-[#1f3b5c] bg-[#071528]/90 hover:border-[#38bdf8]/60'
                      }`}
                    >
                      {/* Top-to-Bottom Key Button */}
                      <button
                        type="button"
                        data-testid={`rift-key-btn-T${cfg.tier}`}
                        onClick={() =>
                          setExpandedTier((prev) => (prev === cfg.tier ? null : cfg.tier))
                        }
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-[9px] bg-[#040c18] border border-[#2c537e] flex items-center justify-center shrink-0">
                            <img
                              src={getItemIconUrl(cfg.keyItemId)}
                              alt={cfg.keyName}
                              className="w-8 h-8 pixelated object-contain"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-pixel text-xs sm:text-sm text-[#ecf6ff]">
                                {cfg.tier}. {cfg.keyName}
                              </span>
                              {status.unlocked ? (
                                <span className="px-2 py-0.5 rounded-[5px] bg-[#063a28] border border-[#34d399]/60 text-[10px] font-bold text-[#6ee7b7] uppercase">
                                  Unlocked
                                </span>
                              ) : status.meetsCompletionReq ? (
                                <span className="px-2 py-0.5 rounded-[5px] bg-[#3b2506] border border-[#fbbf24]/70 text-[10px] font-bold text-[#fde68a] uppercase">
                                  Permit Needed
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-[#2a121b] border border-[#f87171]/60 text-[10px] font-bold text-[#fca5a5] uppercase">
                                  <Lock className="w-3 h-3" />
                                  Locked
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#96b7d8] mt-0.5">
                              {cfg.label} · Owned:{' '}
                              <strong className="font-mono-num text-[#ecf6ff]">{ownedQty}</strong>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-[#040c18] border border-[#2c537e]">
                            <PixobyteIcon className="w-4 h-4 shrink-0" />
                            <span className="font-mono-num text-xs sm:text-sm font-bold text-[#7dd3fc]">
                              {cfg.pixobyteCost}
                            </span>
                          </div>
                          {isExpanded ? (
                            <ChevronDown className="w-5 h-5 text-[#96b7d8]" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-[#96b7d8]" />
                          )}
                        </div>
                      </button>

                      {/* Expanded Requirements & Purchase Panel */}
                      {isExpanded && (
                        <div
                          data-testid={`rift-key-details-T${cfg.tier}`}
                          className="px-4 pb-4 pt-3 border-t border-[#1e4066] bg-[#040c18]/70 flex flex-col gap-3.5"
                        >
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                            {/* Left: Unlock Requirements */}
                            <div className="rounded-[10px] bg-[#061325] border border-[#1d3b5c] p-3.5 flex flex-col gap-2.5">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-[#96b7d8]">
                                Access &amp; Progression Requirements
                              </div>

                              {cfg.tier === 1 ? (
                                <div className="flex items-center gap-2 text-xs text-[#6ee7b7] font-semibold">
                                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                                  <span>Open access — no prerequisite Rift completions or Permit required.</span>
                                </div>
                              ) : (
                                <>
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="text-[#cbd5e1]">
                                        Complete {cfg.requiredPrevCompletions}× T-{cfg.requiredPrevTier} Rifts
                                      </span>
                                        <span
                                          className={`font-mono-num font-bold ${
                                            status.meetsCompletionReq ? 'text-[#6ee7b7]' : 'text-[#fde68a]'
                                          }`}
                                        >
                                          {status.prevCompletions} / {cfg.requiredPrevCompletions}
                                        </span>
                                      </div>
                                      <div className="h-2 rounded-[5px] bg-[#030914] border border-[#1f3b5c] overflow-hidden">
                                        <div
                                          className={`h-full transition-[width] ${
                                            status.meetsCompletionReq ? 'bg-[#34d399]' : 'bg-[#f5b942]'
                                          }`}
                                          style={{ width: `${completionPct}%` }}
                                        />
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#162f4d] text-xs">
                                      <span className="text-[#cbd5e1]">
                                        One-Time T-{cfg.tier} Permit Authorization
                                      </span>
                                      {status.hasPermit ? (
                                        <span className="inline-flex items-center gap-1 font-bold text-[#6ee7b7]">
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          Authorized
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[#fca5a5]">
                                          <RedGemIcon className="w-3.5 h-3.5" />
                                          {formatHudNumber(cfg.permitGemCost)} Gems
                                        </span>
                                      )}
                                    </div>

                                    {!status.hasPermit && (
                                      <button
                                        type="button"
                                        data-testid={`rift-buy-permit-T${cfg.tier}`}
                                        disabled={!permitCheck.ok}
                                        onClick={() => onRiftAction('buy_permit', cfg.tier)}
                                        className="pixel-btn pixel-btn-gold w-full !py-2 !text-xs flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
                                      >
                                        <RedGemIcon className="w-4 h-4 shrink-0" />
                                        <span>
                                          {status.meetsCompletionReq
                                            ? `Purchase T-${cfg.tier} Permit (${formatHudNumber(cfg.permitGemCost)} Gems)`
                                            : `Requires ${cfg.requiredPrevCompletions} T-${cfg.requiredPrevTier} Completions First`}
                                        </span>
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>

                              {/* Right: Ore Pool & Key Purchase */}
                              <div className="rounded-[10px] bg-[#061325] border border-[#1d3b5c] p-3.5 flex flex-col justify-between gap-3">
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#96b7d8]">
                                    <span>Ore Chunks Inside 50×50 Rift</span>
                                    <span className="font-mono-num text-[#7dd3fc]">
                                      Quota: {cfg.oreQuota} · {Math.round(cfg.durationMs / 60000)}m
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {cfg.orePool.map((entry) => {
                                      const oreDef = getItemDef(entry.oreItemId);
                                      return (
                                        <div
                                          key={entry.chunkItemId}
                                          className="flex items-center gap-1.5 px-2 py-1 rounded-[7px] bg-[#040c18] border border-[#234366] text-[11px] font-bold text-[#ecf6ff]"
                                        >
                                          <img
                                            src={getItemIconUrl(entry.oreItemId)}
                                            alt={oreDef?.name ?? 'Ore'}
                                            className="w-5 h-5 pixelated object-contain"
                                            referrerPolicy="no-referrer"
                                          />
                                          <span>{oreDef?.name ?? 'Ore'}</span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-[#162f4d]">
                                  <button
                                    type="button"
                                    data-testid={`rift-buy-key-T${cfg.tier}`}
                                    disabled={!keyCheck.ok}
                                    onClick={() => onRiftAction('buy_key', cfg.tier)}
                                    className="pixel-btn pixel-btn-primary flex-1 !py-2 !text-xs flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
                                  >
                                    <PixobyteIcon className="w-4 h-4 shrink-0" />
                                    <span>
                                      Buy {cfg.keyName} ({cfg.pixobyteCost} Pixobytes)
                                    </span>
                                  </button>
                                {(status.unlocked || isAdminBypass) && ownedQty > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedInsertTier(cfg.tier);
                                      setView('insert');
                                    }}
                                    className="pixel-btn pixel-btn-emerald !py-2 !px-3 !text-xs shrink-0 whitespace-nowrap"
                                  >
                                    Use Key →
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'insert' && (
            <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left: Circular Keyslot Pedestal Console */}
              <div className="lg:col-span-5 rounded-[14px] border-2 border-[#38bdf8]/55 bg-gradient-to-b from-[#09182e] to-[#040a16] p-5 flex flex-col items-center justify-between gap-4">
                <div className="text-center">
                  <div className="font-pixel text-sm text-[#ecf6ff]">CIRCULAR KEYSLOT</div>
                  <div className="text-[11px] text-[#96b7d8]">
                    Select an unlocked Rift Key to charge the portal
                  </div>
                </div>

                {/* Bespoke Circular Keyslot SVG Receptacle */}
                <div className="relative w-44 h-44 flex items-center justify-center">
                  <svg
                    viewBox="0 0 180 180"
                    className="w-full h-full"
                    aria-hidden="true"
                  >
                    <defs>
                      <radialGradient id="riftSlotGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor={insertAccent.ringHex} stopOpacity="0.45" />
                        <stop offset="70%" stopColor={insertAccent.ringHex} stopOpacity="0.12" />
                        <stop offset="100%" stopColor="#020612" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <circle cx="90" cy="90" r="84" fill="url(#riftSlotGlow)" />
                    <circle
                      cx="90"
                      cy="90"
                      r="72"
                      fill="#071324"
                      stroke={insertAccent.ringHex}
                      strokeWidth="5"
                      strokeDasharray="14 6"
                    />
                    <circle
                      cx="90"
                      cy="90"
                      r="56"
                      fill="#030812"
                      stroke="#334155"
                      strokeWidth="4"
                    />
                    <circle
                      cx="90"
                      cy="90"
                      r="44"
                      fill="#061120"
                      stroke={insertCheck.ok ? insertAccent.ringHex : '#475569'}
                      strokeWidth="3"
                    />
                    {/* Keyhole notch markings at N/S/E/W */}
                    <rect x="86" y="14" width="8" height="14" rx="2" fill={insertAccent.ringHex} />
                    <rect x="86" y="152" width="8" height="14" rx="2" fill={insertAccent.ringHex} />
                    <rect x="14" y="86" width="14" height="8" rx="2" fill={insertAccent.ringHex} />
                    <rect x="152" y="86" width="14" height="8" rx="2" fill={insertAccent.ringHex} />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <img
                      src={getItemIconUrl(insertCfg.keyItemId)}
                      alt={insertCfg.keyName}
                      className={`w-14 h-14 pixelated object-contain transition-opacity ${
                        insertOwnedQty > 0 ? 'opacity-100' : 'opacity-30 grayscale'
                      }`}
                      referrerPolicy="no-referrer"
                    />
                    <span className={`font-pixel text-[11px] mt-1 ${insertAccent.text}`}>
                      {insertCfg.keyName}
                    </span>
                  </div>
                </div>

                <div className="w-full space-y-2 text-center">
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-[8px] bg-[#040c18] border border-[#1f3b5c] p-2">
                      <div className="text-[#96b7d8]">Ore Quota</div>
                      <div className="font-mono-num font-bold text-[#ecf6ff]">
                        {insertCfg.oreQuota} Chunks
                      </div>
                    </div>
                    <div className="rounded-[8px] bg-[#040c18] border border-[#1f3b5c] p-2">
                      <div className="text-[#96b7d8] flex items-center justify-center gap-1">
                        <Timer className="w-3 h-3" />
                        <span>Duration</span>
                      </div>
                      <div className="font-mono-num font-bold text-[#ecf6ff]">
                        {Math.round(insertCfg.durationMs / 60000)} Minutes
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="rift-enter-btn"
                    disabled={!insertCheck.ok}
                    onClick={() => {
                      onRiftAction('enter_rift', selectedInsertTier);
                      onClose();
                    }}
                    className="pixel-btn pixel-btn-emerald w-full !py-2.5 !text-xs flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>
                      {insertCheck.ok
                        ? `INSERT ${insertCfg.keyName.toUpperCase()} & ENTER RIFT`
                        : insertCheck.reason}
                    </span>
                  </button>
                </div>
              </div>

              {/* Right: Choose Key Tier to Insert */}
              <div className="lg:col-span-7 flex flex-col gap-2.5">
                <div className="font-pixel text-xs sm:text-sm text-[#ecf6ff]">
                  SELECT KEY TO SLOT INTO PEDESTAL
                </div>
                {RIFT_TIER_CONFIGS.map((cfg) => {
                  const qty = getKeyQty(cfg.keyItemId);
                  const st = getRiftUnlockStatus(cfg.tier, riftCompletions, riftPermits);
                  const acc = TIER_ACCENTS[cfg.tier];
                  const isSel = selectedInsertTier === cfg.tier;
                  return (
                    <button
                      key={cfg.tier}
                      type="button"
                      data-testid={`rift-insert-select-T${cfg.tier}`}
                      onClick={() => setSelectedInsertTier(cfg.tier)}
                      className={`w-full rounded-[11px] border-2 px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer text-left transition-all ${
                        isSel
                          ? `${acc.border} ${acc.bg}`
                          : 'border-[#1f3b5c] bg-[#071528]/85 hover:border-[#38bdf8]/55'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={getItemIconUrl(cfg.keyItemId)}
                          alt={cfg.keyName}
                          className="w-9 h-9 pixelated object-contain shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <div className="font-pixel text-xs text-[#ecf6ff] flex items-center gap-2">
                            <span>
                              {cfg.tier}. {cfg.keyName}
                            </span>
                            {!st.unlocked && !isAdminBypass && <Lock className="w-3.5 h-3.5 text-[#fca5a5]" />}
                          </div>
                          <div className="text-[11px] text-[#96b7d8] truncate">
                            {cfg.orePool
                              .map((o) => getItemDef(o.oreItemId)?.name ?? 'Ore')
                              .join(', ')}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono-num text-xs font-bold ${
                            qty > 0 ? 'text-[#6ee7b7]' : 'text-[#96b7d8]'
                          }`}
                        >
                          Owned: {qty}
                        </div>
                        <div className="text-[10px] text-[#96b7d8]">
                          Done: {riftCompletions[cfg.tier] ?? 0}
                        </div>
                      </div>
                    </button>
                  );
                })}
                {!insertStatus.unlocked && (
                  isAdminBypass ? (
                    <div
                      data-testid="rift-admin-bypass-note"
                      className="text-xs text-[#7dd3fc] bg-[#071f36]/85 border border-[#38bdf8]/45 rounded-[9px] px-3 py-2"
                    >
                      Admin Bypass Active · Completion &amp; Permit locks are bypassed when using an owned key.
                    </div>
                  ) : (
                    <div className="text-xs text-[#fde68a] bg-[#2a1d06]/80 border border-[#f5b942]/50 rounded-[9px] px-3 py-2">
                      Unlock T-{selectedInsertTier} in <strong>Take me to your Store</strong> first (requires{' '}
                      {insertStatus.requiredPrevCompletions} T-{insertStatus.prevTier} completions &amp;{' '}
                      {formatHudNumber(insertStatus.permitGemCost)} Gems Permit).
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RiftTerminalModal;

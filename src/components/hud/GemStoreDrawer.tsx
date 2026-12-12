import React, { useState } from 'react';
import { GEM_STORE_LISTINGS, type StoreSection } from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import { formatHudNumber } from '../../game/format.ts';
import { isOpeningFrameTickLocked, openingFrameTick } from '../../game/openingFrameTick.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import { AnimatedCurrencyValue } from '../AnimatedCurrencyValue.tsx';
import { RedGemIcon } from '../RedGemIcon.tsx';
import { WindowCloseButton } from '../WindowCloseButton.tsx';

export interface GemStoreDrawerProps {
  isPortrait: boolean;
  gems: number;
  gameConfig: GameConfig;
  onBuyGemStore: (listingId: string) => void;
  onClose: () => void;
}

export const GemStoreDrawer: React.FC<GemStoreDrawerProps> = ({
  isPortrait,
  gems,
  gameConfig,
  onBuyGemStore,
  onClose,
}) => {
  const [storeCategory, setStoreCategory] = useState<StoreSection>('seeds');

  return (
    <div
      className={`pointer-events-auto fixed left-2 ${
        isPortrait
          ? 'top-[98px] max-h-[calc(100dvh-13.5rem)]'
          : 'top-[106px] max-h-[calc(100dvh-10.5rem)]'
      } z-20 w-[min(22rem,calc(100vw-1rem))] pixel-box p-3 flex flex-col gap-2.5 text-[#ecf6ff]`}
    >
      <div className="pixel-box-header -mx-3 -mt-3 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="ui-pixel-heading text-xs text-[#ecf6ff]">Gem Store</h2>
          <span className="inline-flex items-center gap-1 text-xs font-mono-num font-bold text-[#fca5a5]">
            <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
            <AnimatedCurrencyValue value={gems} testId="gemstore-balance-ticker" />
          </span>
        </div>
        <WindowCloseButton
          size="sm"
          testId="store-close-btn"
          ariaLabel="Close Gem Store"
          onClick={onClose}
        />
      </div>
      <div className="grid grid-cols-3 gap-1">
        {(['seeds', 'blocks', 'wearables'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setStoreCategory(cat)}
            className={`py-1.5 rounded-[8px] border text-[10px] font-pixel uppercase cursor-pointer whitespace-nowrap transition-colors ${
              storeCategory === cat
                ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8] hover:text-[#ecf6ff]'
            }`}
          >
            {cat === 'seeds' ? 'Farming' : cat === 'blocks' ? 'Blocks & Tech' : 'Gear'}
          </button>
        ))}
      </div>
      <div
        key={storeCategory}
        className="flex flex-col gap-1.5 overflow-y-auto pr-1 hud-subview-enter"
      >
        {(gameConfig.storeListings ?? GEM_STORE_LISTINGS)
          .filter((l) => l.section === storeCategory)
          .map((listing) => {
            const canAfford = gems >= listing.gemPrice;
            return (
              <div
                key={listing.id}
                className="pixel-slot flex items-center justify-between gap-2 p-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={getItemIconUrl(listing.iconItemId)}
                    alt={listing.name}
                    className="w-7 h-7 pixelated shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#ecf6ff] leading-tight">{listing.name}</div>
                    <div className="text-[10px] text-[#96b7d8] leading-tight mt-0.5">{listing.description}</div>
                    {listing.randomPool && listing.randomPool.entries.length > 0 && (
                      <div className="text-[10px] text-[#7dd3fc] font-mono-num leading-tight mt-0.5">
                        Core + {listing.randomPool.rolls} random drops from {listing.randomPool.entries.length} items
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid={`gemstore-buy-${listing.id}`}
                  disabled={!canAfford}
                  onClick={() => {
                    if (isOpeningFrameTickLocked()) return;
                    openingFrameTick();
                    onBuyGemStore(listing.id);
                  }}
                  className="pixel-btn pixel-btn-primary disabled:opacity-40 !py-1 !px-2 !text-[10px] font-mono-num inline-flex items-center gap-1.5 shrink-0"
                >
                  <span className="font-bold text-[9px] whitespace-nowrap">Buy For</span>
                  <span
                    data-testid={`gemstore-price-pill-${listing.id}`}
                    className="px-2 py-0.5 rounded-full bg-[#061224]/90 border border-[#38bdf8]/60 text-[#ecf6ff] font-mono-num font-bold text-[10px] inline-flex items-center gap-0.5"
                  >
                    <span>{formatHudNumber(listing.gemPrice)}</span>
                    <RedGemIcon className="w-3 h-3 shrink-0" />
                  </span>
                </button>
              </div>
            );
          })}
      </div>
    </div>
  );
};

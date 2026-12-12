import React, { useEffect, useRef, useState } from 'react';
import {
  getSceneryThemeSpec,
  SCENERY_THEME_SPECS,
  type SceneryThemeSpec,
  type WorldSceneryTheme,
} from '../../game/catalog.ts';
import { drawSceneryThemeBackdrop } from '../../game/engineBackdrops.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';

interface ScenicModulatorModalProps {
  currentTheme: WorldSceneryTheme;
  inventory: InventorySlot[];
  preselectedOrbItemId?: number | null;
  onApplyOrb: (orbItemId: number) => void;
}

const ThemeBackdropPreviewSvg: React.FC<{ theme: WorldSceneryTheme }> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const render = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          drawSceneryThemeBackdrop(ctx, canvas.width, canvas.height, nowMs, theme, 0, 0, 1);
        }
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={112}
      data-testid={`scenic-preview-canvas-${theme}`}
      className="w-full h-16 rounded-[7px] border border-[#38bdf8]/45 bg-[#04091a] pixelated block"
    />
  );
};

export const ScenicModulatorModal: React.FC<ScenicModulatorModalProps> = ({
  currentTheme,
  inventory,
  preselectedOrbItemId,
  onApplyOrb,
}) => {
  const initialSpec =
    (preselectedOrbItemId &&
      SCENERY_THEME_SPECS.find((s) => s.orbItemId === preselectedOrbItemId)) ||
    SCENERY_THEME_SPECS.find((s) => s.theme === currentTheme) ||
    SCENERY_THEME_SPECS[0];

  const [selectedTheme, setSelectedTheme] = useState<WorldSceneryTheme>(initialSpec.theme);

  useEffect(() => {
    if (preselectedOrbItemId) {
      const matched = SCENERY_THEME_SPECS.find((s) => s.orbItemId === preselectedOrbItemId);
      if (matched) setSelectedTheme(matched.theme);
    }
  }, [preselectedOrbItemId]);

  const getOrbCount = (orbItemId: number): number =>
    inventory.reduce((sum, slot) => (slot.itemId === orbItemId ? sum + slot.qty : sum), 0);

  const selectedSpec: SceneryThemeSpec = getSceneryThemeSpec(selectedTheme);
  const activeSpec: SceneryThemeSpec = getSceneryThemeSpec(currentTheme);
  const selectedOrbQty = getOrbCount(selectedSpec.orbItemId);
  const isAlreadyActive = currentTheme === selectedSpec.theme;
  const canApply = !isAlreadyActive && selectedOrbQty >= 1;

  return (
    <div
      data-testid="scenic-modulator-panel"
      className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[#2c537e]/70 bg-[#071326]/90 px-2.5 py-1.5">
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] uppercase tracking-wide text-[#7dd3fc] font-bold">
            Active World Scenery
          </span>
          <span className="text-xs font-extrabold text-[#ecf6ff] truncate">
            {activeSpec.name}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-[5px] border border-[#38bdf8]/45 bg-[#0a2342] text-[10px] font-pixel text-[#7dd3fc] shrink-0">
          1 / World
        </span>
      </div>

      {/* Live Preview Banner of Selected Theme */}
      <div className="flex flex-col gap-1.5 rounded-[9px] border border-[#346094]/80 bg-[#091933]/90 p-2">
        <ThemeBackdropPreviewSvg theme={selectedSpec.theme} />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#ffffff] leading-tight">
            {selectedSpec.conceptNumber ? `#${selectedSpec.conceptNumber} ${selectedSpec.name}` : selectedSpec.name}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded-[4px] font-mono-num text-[10px] font-bold border shrink-0 ${
              selectedOrbQty > 0
                ? 'border-[#34d399]/60 bg-[#064e3b]/60 text-[#6ee7b7]'
                : 'border-[#64748b]/50 bg-[#0f172a] text-[#94a3b8]'
            }`}
          >
            {selectedOrbQty}× Orb
          </span>
        </div>
        <p className="text-[11px] text-[#b8d3ee] leading-snug">
          {selectedSpec.description}
        </p>
        {selectedSpec.signatureEventLabel && (
          <div className="text-[10px] text-[#7dd3fc] font-semibold leading-tight">
            Signature Event: <span className="text-[#e0f2fe] font-normal">{selectedSpec.signatureEventLabel}</span>
          </div>
        )}
      </div>

      {/* Selectable Shifter Orb Themes */}
      <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
        {SCENERY_THEME_SPECS.map((spec) => {
          const qty = getOrbCount(spec.orbItemId);
          const isSelected = selectedTheme === spec.theme;
          const isActive = currentTheme === spec.theme;
          return (
            <button
              key={spec.theme}
              type="button"
              data-testid={`scenic-theme-option-${spec.theme}`}
              onClick={() => setSelectedTheme(spec.theme)}
              className={`relative flex items-center gap-2 rounded-[8px] border p-2 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#38bdf8] bg-[#102d56] shadow-[0_0_12px_rgba(56,189,248,0.22)]'
                  : 'border-[#25446b] bg-[#081529] hover:border-[#3b6ca8]'
              }`}
            >
              <img
                src={getItemIconUrl(spec.orbItemId)}
                alt={spec.shortLabel}
                className="w-7 h-7 shrink-0 pixelated"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-[#ecf6ff] truncate">
                  {spec.shortLabel}
                </div>
                <div className="flex items-center gap-1 text-[10px] font-mono-num">
                  <span className={qty > 0 ? 'text-[#6ee7b7] font-bold' : 'text-[#64748b]'}>
                    {qty}×
                  </span>
                  {isActive && (
                    <span className="text-[#fde047] font-bold uppercase text-[9px]">
                      Active
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Shift Action Button (Consumes 1 Shifter Orb) */}
      <button
        type="button"
        data-testid="scenic-modulator-apply-btn"
        disabled={!canApply}
        onClick={() => onApplyOrb(selectedSpec.orbItemId)}
        className={`w-full min-h-[44px] py-2 px-3 rounded-[9px] border-2 font-pixel text-xs uppercase tracking-wide transition-all ${
          canApply
            ? 'border-[#7dd3fc] bg-gradient-to-b from-[#0ea5e9] via-[#0284c7] to-[#0369a1] text-white hover:brightness-110 active:scale-[0.98] cursor-pointer shadow-[0_6px_16px_rgba(2,132,199,0.45)]'
            : 'border-[#25446b] bg-[#0a182d] text-[#64748b] cursor-not-allowed'
        }`}
      >
        {isAlreadyActive
          ? 'Already Active in This World'
          : selectedOrbQty < 1
            ? `Need 1× ${selectedSpec.shortLabel} Shifter Orb`
            : `Consume 1× Orb & Shift Scenery`}
      </button>

      <span className="text-[10px] text-[#84a6c8] leading-tight text-center">
        Requires a Shifter Orb from the Gem Store. Scenery updates instantly for everyone in this world.
      </span>
    </div>
  );
};

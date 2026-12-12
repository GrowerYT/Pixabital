import React, { useEffect, useRef, useState } from 'react';
import type { EquippedWearables } from '../../game/pixelArt.ts';
import {
  drawModularCharacter,
  isWingWearable,
  PLAYER_LOGICAL_H,
  PLAYER_LOGICAL_W,
} from '../../game/playerSpriteHD.ts';
import {
  isKnightCapeWearable,
  isKnightHelmWearable,
  isWearableAuraItem,
} from '../../game/wearableKnightAuraArt.ts';
import {
  isSciFiArmorBack,
  isSciFiArmorHead,
  isSciFiArmorTorso,
} from '../../game/wearableSciFiArmorArt.ts';
import { subscribeTextureUpdates } from '../../game/textureOverrides.ts';

export interface HubAvatarStageProps {
  equipped: EquippedWearables;
  isAdmin?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  pulseSeq?: number;
  className?: string;
}

const SIZE_DIMENSIONS: Record<
  NonNullable<HubAvatarStageProps['size']>,
  { box: string; canvasW: number; canvasH: number; renderClass: string; bottomPad: number }
> = {
  xs: {
    box: 'w-11 h-12',
    canvasW: 84,
    canvasH: 100,
    renderClass: 'w-11 h-12',
    bottomPad: 8,
  },
  sm: {
    box: 'w-14 h-16',
    canvasW: 84,
    canvasH: 100,
    renderClass: 'w-14 h-16',
    bottomPad: 9,
  },
  md: {
    box: 'w-20 h-24',
    canvasW: 88,
    canvasH: 104,
    renderClass: 'w-20 h-24',
    bottomPad: 10,
  },
  lg: {
    box: 'w-24 h-28 sm:w-28 sm:h-32',
    canvasW: 96,
    canvasH: 112,
    renderClass: 'w-24 h-28 sm:w-28 sm:h-32',
    bottomPad: 10,
  },
};

export const HubAvatarStage: React.FC<HubAvatarStageProps> = React.memo(
  ({ equipped, isAdmin = false, size = 'md', pulseSeq = 0, className = '' }) => {
    const safeEquipped: EquippedWearables = equipped ?? {};
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [textureRev, setTextureRev] = useState(0);
    const dims = SIZE_DIMENSIONS[size];

    useEffect(() => {
      return subscribeTextureUpdates(() => setTextureRev((v) => v + 1));
    }, []);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

      const renderFrame = (nowMs: number) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        const drawX = Math.round((canvas.width - PLAYER_LOGICAL_W) * 0.5);
        const drawY = Math.round(canvas.height - PLAYER_LOGICAL_H - dims.bottomPad);
        drawModularCharacter(ctx, drawX, drawY, {
          facing: 1,
          vx: 0,
          vy: 0,
          grounded: true,
          punching: false,
          placing: false,
          shirtColor: '#3f8fd9',
          walkPhase: 0,
          nowMs,
          punchProgress: 0,
          equipped: safeEquipped,
        });
      };

      renderFrame(performance.now());

      if (prefersReducedMotion) return;

      const hasAnimatedWearable =
        isWingWearable(safeEquipped.back) ||
        isKnightCapeWearable(safeEquipped.back) ||
        isKnightHelmWearable(safeEquipped.head) ||
        isWearableAuraItem(safeEquipped.aura) ||
        isSciFiArmorBack(safeEquipped.back) ||
        isSciFiArmorHead(safeEquipped.head) ||
        isSciFiArmorTorso(safeEquipped.torso) ||
        Boolean(safeEquipped.hand);

      if (!hasAnimatedWearable) return;

      let rafId = 0;
      let lastDraw = 0;
      const tick = (t: number) => {
        if (t - lastDraw >= 95) {
          lastDraw = t;
          renderFrame(t);
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
      return () => window.cancelAnimationFrame(rafId);
    }, [safeEquipped, textureRev, dims.bottomPad, dims.canvasW, dims.canvasH]);

    return (
      <div
        data-testid="hub-avatar-stage"
        className={`relative shrink-0 ${dims.box} rounded-[11px] border overflow-hidden flex items-center justify-center ${
          isAdmin
            ? 'border-[#f5b942]/55 bg-gradient-to-b from-[#2a121c]/90 via-[#150811]/92 to-[#0b040a]/96'
            : 'border-[#38bdf8]/45 bg-gradient-to-b from-[#0d2448]/88 via-[#07152e]/92 to-[#040c1c]/96'
        } ${className}`}
      >
        {/* Cosmic Pedestal Floor Ring */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-[74%] h-3 rounded-full border ${
            isAdmin
              ? 'border-[#f5b942]/55 bg-[#f5b942]/18 shadow-[0_0_12px_rgba(245,185,66,0.32)]'
              : 'border-[#38bdf8]/55 bg-[#38bdf8]/18 shadow-[0_0_12px_rgba(56,189,248,0.32)]'
          }`}
        />

        {/* Reactive Equip / Gear Update Ring Pulse */}
        {pulseSeq > 0 && (
          <div
            key={`pulse-${pulseSeq}`}
            aria-hidden="true"
            className={`hub-pedestal-pulse pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[76%] h-4 rounded-full border-2 ${
              isAdmin ? 'border-[#fde047]' : 'border-[#7dd3fc]'
            }`}
          />
        )}

        <canvas
          ref={canvasRef}
          width={dims.canvasW}
          height={dims.canvasH}
          aria-label="Equipped Explorer Avatar"
          className={`hub-avatar-float relative z-10 ${dims.renderClass} pixelated object-contain pointer-events-none`}
        />
      </div>
    );
  }
);

HubAvatarStage.displayName = 'HubAvatarStage';

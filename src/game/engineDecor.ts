import { TILE_SIZE } from './constants.ts';
import {
  ATM_MIN_INTERVAL_MS,
  getItemDef,
} from './catalog.ts';
import { getEntrancePortalFrameSprite } from './pixelArt.ts';
import { getPlantGrowthState } from './rules.ts';
import { COSMIC_AETHER_CANVAS, COSMIC_CANVAS_FONTS } from './uiTheme.ts';
import {
  ATM_POWER_MILLI_UNITS,
  formatPowerUnits,
  getEffectiveMatteragenCycleMs,
  getEffectiveMatteragenPowerMilliUnits,
  getProviderStatus,
} from './homeworld.ts';
import type {
  AtmMachineRecord,
  MatteragenRecord,
  PlantedTree,
} from './worldGen.ts';

export interface PlayerAnnouncementItem {
  text: string;
  tone: 'info' | 'gold' | 'emerald' | 'ruby';
  life: number;
  maxLife: number;
}

export interface PlayerTitleCacheEntry {
  canvas: HTMLCanvasElement;
  textOffsetCssX: number;
  textCssWidth: number;
  iconCssHeight: number;
}

export interface PortalTransitionViewState {
  kind: 'enter' | 'leave';
  progress: number;
}

export function formatRemainingCycleLabel(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  if (totalSec <= 0) return '0s';
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function drawSeedProgressPopup(
  ctx: CanvasRenderingContext2D,
  plant: PlantedTree,
  centerX: number,
  bottomY: number,
  viewCssW: number
) {
  const wallNowMs = Date.now();
  const g = getPlantGrowthState(plant, wallNowMs);
  const seedName = getItemDef(plant.seedId)?.name ?? 'Seed';
  const remainingSec = Math.max(0, Math.ceil(g.remainingMs / 1000));
  const timerLabel =
    g.stage === 'mature' || remainingSec <= 0
      ? 'Ready to Harvest!'
      : remainingSec >= 60
        ? `${Math.floor(remainingSec / 60)}m ${remainingSec % 60}s`
        : `${remainingSec}s`;

  ctx.save();
  ctx.font = 'bold 11px "Pixelify Sans", monospace';
  const nameW = ctx.measureText(seedName).width;
  ctx.font = 'bold 10px "Pixelify Sans", monospace';
  const timerW = ctx.measureText(timerLabel).width;
  const boxW = Math.ceil(Math.max(nameW, timerW) + 16);
  const boxH = 30;
  const bx = Math.round(Math.max(6, Math.min(viewCssW - boxW - 6, centerX - boxW * 0.5)));
  const by = Math.round(Math.max(6, bottomY - boxH));

  // Unified Deep Cosmic Slate & Frosted Aether Glass Seed Progress Popup
  const grad = ctx.createLinearGradient(bx, by, bx, by + boxH);
  grad.addColorStop(0, COSMIC_AETHER_CANVAS.hullTop);
  grad.addColorStop(1, COSMIC_AETHER_CANVAS.hullBottom);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 8);
  ctx.fill();

  ctx.strokeStyle = COSMIC_AETHER_CANVAS.frostSpecular;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx + 6, by + 2.5);
  ctx.lineTo(bx + boxW - 6, by + 2.5);
  ctx.stroke();

  ctx.strokeStyle =
    g.stage === 'mature' ? COSMIC_AETHER_CANVAS.emerald : COSMIC_AETHER_CANVAS.borderPrimary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx + 1, by + 1, boxW - 2, boxH - 2, 7);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 11px "Pixelify Sans", monospace';
  ctx.fillStyle = COSMIC_AETHER_CANVAS.textPrimary;
  ctx.fillText(seedName, bx + boxW * 0.5, by + 10);

  ctx.font = 'bold 10px "Pixelify Sans", monospace';
  ctx.fillStyle =
    g.stage === 'mature' ? COSMIC_AETHER_CANVAS.emerald : COSMIC_AETHER_CANVAS.cyan;
  ctx.fillText(timerLabel, bx + boxW * 0.5, by + 22);
  ctx.restore();
}

export function drawBlockProgressCard(
  ctx: CanvasRenderingContext2D,
  titleLabel: string,
  statusLabel: string,
  isReady: boolean,
  centerX: number,
  bottomY: number,
  viewCssW: number
) {
  ctx.save();
  ctx.font = 'bold 11px "Pixelify Sans", monospace';
  const nameW = ctx.measureText(titleLabel).width;
  ctx.font = 'bold 10px "Pixelify Sans", monospace';
  const timerW = ctx.measureText(statusLabel).width;
  const boxW = Math.ceil(Math.max(nameW, timerW) + 18);
  const boxH = 30;
  const bx = Math.round(Math.max(6, Math.min(viewCssW - boxW - 6, centerX - boxW * 0.5)));
  const by = Math.round(Math.max(6, bottomY - boxH));

  const grad = ctx.createLinearGradient(bx, by, bx, by + boxH);
  grad.addColorStop(0, COSMIC_AETHER_CANVAS.hullTop);
  grad.addColorStop(1, COSMIC_AETHER_CANVAS.hullBottom);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 8);
  ctx.fill();

  ctx.strokeStyle = COSMIC_AETHER_CANVAS.frostSpecular;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx + 6, by + 2.5);
  ctx.lineTo(bx + boxW - 6, by + 2.5);
  ctx.stroke();

  ctx.strokeStyle = isReady ? COSMIC_AETHER_CANVAS.emerald : COSMIC_AETHER_CANVAS.borderPrimary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx + 1, by + 1, boxW - 2, boxH - 2, 7);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 11px "Pixelify Sans", monospace';
  ctx.fillStyle = COSMIC_AETHER_CANVAS.textPrimary;
  ctx.fillText(titleLabel, bx + boxW * 0.5, by + 10);

  ctx.font = 'bold 10px "Pixelify Sans", monospace';
  ctx.fillStyle = isReady ? COSMIC_AETHER_CANVAS.emerald : COSMIC_AETHER_CANVAS.cyan;
  ctx.fillText(statusLabel, bx + boxW * 0.5, by + 22);
  ctx.restore();
}

export function drawGeneratorProgressPopup(
  ctx: CanvasRenderingContext2D,
  engine: MatteragenRecord,
  centerX: number,
  bottomY: number,
  viewCssW: number
) {
  const wallNowMs = Date.now();
  const status = getProviderStatus(engine);
  const cycleLv = Math.max(1, engine.cycleEfficiencyLevel ?? 1);
  const energyLv = Math.max(1, engine.energeticEfficiencyLevel ?? 1);
  const engName = getItemDef(engine.typeId)?.name ?? 'Matteragen';
  const intervalMs = getEffectiveMatteragenCycleMs(engine.typeId, cycleLv);
  const drawU = formatPowerUnits(getEffectiveMatteragenPowerMilliUnits(engine.typeId, energyLv));
  const dropTotal = (engine.storedDrops ?? []).reduce((sum, d) => sum + (d?.count || 0), 0);
  let statusLabel: string;
  if (status === 'ready') {
    statusLabel = `READY! Punch or Tap (${dropTotal} Items)`;
  } else if (status === 'active') {
    const remainingMs = Math.max(0, (engine.cycleStartedAtMs || engine.lastHarvestMs) + intervalMs - wallNowMs);
    statusLabel =
      remainingMs <= 0
        ? 'Finalizing Cycle...'
        : `Active (${drawU} U) · ${formatRemainingCycleLabel(remainingMs)}`;
  } else {
    statusLabel = `IDLE · Tap to Activate (${drawU} U)`;
  }

  drawBlockProgressCard(ctx, engName, statusLabel, status === 'ready', centerX, bottomY, viewCssW);
}

export function drawAtmProgressPopup(
  ctx: CanvasRenderingContext2D,
  atm: AtmMachineRecord,
  centerX: number,
  bottomY: number,
  viewCssW: number
) {
  const wallNowMs = Date.now();
  const status = getProviderStatus(atm);
  const intervalMs = Math.max(ATM_MIN_INTERVAL_MS, atm.intervalMs || ATM_MIN_INTERVAL_MS);
  const gemsReady = Math.max(5, Math.round(atm.storedGems || 0));
  const atmU = formatPowerUnits(ATM_POWER_MILLI_UNITS);
  let statusLabel: string;
  if (status === 'ready') {
    statusLabel = `READY! Punch to Collect (+${gemsReady} Gems)`;
  } else if (status === 'active') {
    const remainingMs = Math.max(0, (atm.cycleStartedAtMs || atm.lastHarvestMs) + intervalMs - wallNowMs);
    statusLabel =
      remainingMs <= 0
        ? 'Synthesizing Gems...'
        : `Active (${atmU} U) · ${formatRemainingCycleLabel(remainingMs)}`;
  } else {
    statusLabel = `IDLE · Tap to Activate (${atmU} U)`;
  }

  drawBlockProgressCard(ctx, 'ATM Machine', statusLabel, status === 'ready', centerX, bottomY, viewCssW);
}

export function drawPlayerAnnouncements(
  ctx: CanvasRenderingContext2D,
  announcements: readonly PlayerAnnouncementItem[],
  centerX: number,
  bottomY: number,
  viewCssW: number
) {
  ctx.save();
  ctx.font = 'bold 11px "Pixelify Sans", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let cursorY = bottomY;
  for (let i = announcements.length - 1; i >= 0; i--) {
    const ann = announcements[i];
    const alpha = Math.max(0, Math.min(1, ann.life / 0.35));
    const tw = ctx.measureText(ann.text).width;
    const boxW = Math.ceil(tw + 14);
    const boxH = 20;
    const bx = Math.round(Math.max(6, Math.min(viewCssW - boxW - 6, centerX - boxW * 0.5)));
    const by = Math.round(Math.max(6, cursorY - boxH));
    const borderCol =
      ann.tone === 'gold'
        ? COSMIC_AETHER_CANVAS.gold
        : ann.tone === 'emerald'
          ? COSMIC_AETHER_CANVAS.emerald
          : ann.tone === 'ruby'
            ? COSMIC_AETHER_CANVAS.coral
            : COSMIC_AETHER_CANVAS.borderPrimary;
    const textCol =
      ann.tone === 'gold'
        ? COSMIC_AETHER_CANVAS.goldText
        : ann.tone === 'emerald'
          ? '#6ee7b7'
          : ann.tone === 'ruby'
            ? '#fecaca'
            : COSMIC_AETHER_CANVAS.textPrimary;

    ctx.globalAlpha = alpha;
    const grad = ctx.createLinearGradient(bx, by, bx, by + boxH);
    grad.addColorStop(0, COSMIC_AETHER_CANVAS.hullTop);
    grad.addColorStop(1, COSMIC_AETHER_CANVAS.hullBottom);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 7);
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx + 1, by + 1, boxW - 2, boxH - 2, 6);
    ctx.stroke();

    ctx.fillStyle = textCol;
    ctx.fillText(ann.text, bx + boxW * 0.5, by + boxH * 0.5 + 0.5);
    cursorY = by - 3;
  }
  ctx.restore();
}

export function drawPlayerSpeechCloud(
  ctx: CanvasRenderingContext2D,
  text: string,
  startedAt: number,
  expiresAt: number,
  wallNowMs: number,
  centerX: number,
  bottomY: number,
  viewCssW: number
): number {
  ctx.save();
  const font = 'bold 12px "Plus Jakarta Sans", "Pixelify Sans", sans-serif';
  ctx.font = font;

  const maxTextWidth = 188;
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushLineWithHardBreak = (token: string) => {
    let chunk = '';
    for (const ch of token) {
      const next = chunk + ch;
      if (ctx.measureText(next).width > maxTextWidth && chunk.length > 0) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk = next;
      }
    }
    return chunk;
  };

  for (const word of words) {
    if (ctx.measureText(word).width > maxTextWidth) {
      if (current) {
        lines.push(current);
        current = '';
      }
      current = pushLineWithHardBreak(word);
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxTextWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const displayLines = lines.slice(0, 3);
  if (lines.length > 3) {
    const last = displayLines[2];
    displayLines[2] = last.length > 3 ? `${last.slice(0, -3)}...` : `${last}...`;
  }

  let widest = 0;
  for (const l of displayLines) {
    widest = Math.max(widest, Math.ceil(ctx.measureText(l).width));
  }

  const lineH = 15;
  const padX = 11;
  const padY = 7;
  const tailH = 6;
  const boxW = Math.max(38, widest + padX * 2);
  const boxH = displayLines.length * lineH + padY * 2;
  const bx = Math.round(Math.max(6, Math.min(viewCssW - boxW - 6, centerX - boxW * 0.5)));
  const by = Math.round(Math.max(6, bottomY - boxH - tailH));

  const elapsedMs = Math.max(0, wallNowMs - startedAt);
  const remainingMs = Math.max(0, expiresAt - wallNowMs);
  const fadeIn = Math.min(1, elapsedMs / 120);
  const fadeOut = remainingMs < 350 ? Math.max(0, remainingMs / 350) : 1;
  ctx.globalAlpha = fadeIn * fadeOut;

  // Cloud body with soft pixel-art stepped rim + cosmic frost fill
  const grad = ctx.createLinearGradient(bx, by, bx, by + boxH);
  grad.addColorStop(0, 'rgba(248, 252, 255, 0.97)');
  grad.addColorStop(1, 'rgba(224, 242, 254, 0.96)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 9);
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 9);
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(bx + 1.5, by + 1.5, boxW - 3, boxH - 3, 7.5);
  ctx.stroke();

  // Speech cloud pointer tail anchored toward player head
  const tailTipX = Math.round(Math.max(bx + 12, Math.min(bx + boxW - 12, centerX)));
  const tailBaseY = by + boxH - 1;
  ctx.fillStyle = 'rgba(224, 242, 254, 0.97)';
  ctx.beginPath();
  ctx.moveTo(tailTipX - 5, tailBaseY);
  ctx.lineTo(tailTipX, tailBaseY + tailH);
  ctx.lineTo(tailTipX + 5, tailBaseY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tailTipX - 5, tailBaseY + 0.5);
  ctx.lineTo(tailTipX, tailBaseY + tailH);
  ctx.lineTo(tailTipX + 5, tailBaseY + 0.5);
  ctx.stroke();

  // Text lines
  ctx.font = font;
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textCenterX = bx + boxW * 0.5;
  for (let i = 0; i < displayLines.length; i++) {
    const ly = by + padY + lineH * (i + 0.5);
    ctx.fillText(displayLines[i], textCenterX, ly);
  }

  ctx.restore();
  return boxH + tailH;
}

export function drawPlayerTypingIndicator(
  ctx: CanvasRenderingContext2D,
  nowMs: number,
  centerX: number,
  bottomY: number,
  viewCssW: number
): number {
  ctx.save();
  const bob = Math.sin(nowMs * 0.006) * 1.5;
  const boxW = 36;
  const boxH = 20;
  const tailH = 5;
  const bx = Math.round(Math.max(6, Math.min(viewCssW - boxW - 6, centerX - boxW * 0.5)));
  const by = Math.round(Math.max(6, bottomY - boxH - tailH + bob));

  // Pixel chatbox icon shell
  const grad = ctx.createLinearGradient(bx, by, bx, by + boxH);
  grad.addColorStop(0, COSMIC_AETHER_CANVAS.hullTop);
  grad.addColorStop(1, COSMIC_AETHER_CANVAS.hullBottom);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 7);
  ctx.fill();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1, 6.5);
  ctx.stroke();

  // Pointer tail
  const tailTipX = Math.round(Math.max(bx + 10, Math.min(bx + boxW - 10, centerX)));
  const tailBaseY = by + boxH - 1;
  ctx.fillStyle = COSMIC_AETHER_CANVAS.hullBottom;
  ctx.beginPath();
  ctx.moveTo(tailTipX - 4, tailBaseY);
  ctx.lineTo(tailTipX, tailBaseY + tailH);
  ctx.lineTo(tailTipX + 4, tailBaseY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tailTipX - 4, tailBaseY);
  ctx.lineTo(tailTipX, tailBaseY + tailH);
  ctx.lineTo(tailTipX + 4, tailBaseY);
  ctx.stroke();

  // 3 animated bouncing typing dots inside the chatbox icon
  for (let i = 0; i < 3; i++) {
    const phase = nowMs * 0.009 - i * 0.95;
    const wave = Math.max(0, Math.sin(phase));
    const dotOffsetY = -Math.round(wave * 3.2);
    const dotX = bx + 10 + i * 8;
    const dotY = by + 10 + dotOffsetY;
    ctx.fillStyle = wave > 0.35 ? '#7dd3fc' : '#e2e8f0';
    ctx.fillRect(dotX - 2, dotY - 2, 4, 4);
  }

  ctx.restore();
  return boxH + tailH;
}

export function getPlayerTitleCanvas(
  cache: Map<string, PlayerTitleCacheEntry>,
  name: string,
  isAdmin: boolean,
  access: 'owner' | 'shared' | 'guest'
): PlayerTitleCacheEntry {
  const displayName = name;
  const roleIconKind = isAdmin ? 'admin' : access;
  const cacheKey = `bgless_aether_v5::${displayName}::${roleIconKind}`;
  const existing = cache.get(cacheKey);
  if (existing) return existing;

  const baseScale = 1.1; // +10% larger nameplate font & role badge
  const scaleBoost = baseScale * (isAdmin ? 1.1 : 1);
  const circleDia = Math.round(20 * scaleBoost);
  const gap = Math.round(5 * scaleBoost);
  const fontPx = Math.round(13 * scaleBoost);
  const fontStr = `bold ${fontPx}px "Pixelify Sans", monospace`;

  const tmpC = document.createElement('canvas');
  const measureCtx = tmpC.getContext('2d')!;
  measureCtx.font = fontStr;
  const textW = Math.ceil(measureCtx.measureText(displayName).width);

  // Backgroundless layout: only the circular role icon badge + high-contrast outlined username
  const rightPad = Math.round(4 * baseScale);
  const pillH = Math.max(circleDia + 2, fontPx + 6);
  const pillW = Math.ceil(pillH + gap + textW + rightPad);

  const c = document.createElement('canvas');
  c.width = pillW * 2;
  c.height = pillH * 2;

  const ctx = c.getContext('2d')!;
  ctx.scale(2, 2);

  const cy = pillH / 2;
  const circCx = pillH / 2;
  const circCy = cy;
  const r = Math.max(6, pillH / 2 - 2.3);

  // Draw Role Icon aligned flush inside the left circular boundary
  if (roleIconKind === 'admin') {
    ctx.fillStyle = '#2a0f18';
    ctx.beginPath();
    ctx.arc(circCx, circCy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const u = Math.max(2, Math.round(circleDia * 0.11));
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(Math.round(circCx - u * 2.5), Math.round(circCy + u * 0.7), u * 5, u * 1.1);
    ctx.fillRect(Math.round(circCx - u * 2.5), Math.round(circCy - u * 1.3), u * 1.1, u * 2.2);
    ctx.fillRect(Math.round(circCx - u * 0.55), Math.round(circCy - u * 1.9), u * 1.1, u * 2.8);
    ctx.fillRect(Math.round(circCx + u * 1.4), Math.round(circCy - u * 1.3), u * 1.1, u * 2.2);
    ctx.fillRect(Math.round(circCx - u * 1.6), Math.round(circCy - u * 0.2), u * 3.2, u * 1.1);
    ctx.fillStyle = '#ff9f1c';
    ctx.fillRect(Math.round(circCx - u * 2.2), Math.round(circCy + u * 0.8), u * 4.4, u * 0.7);
    ctx.fillStyle = '#38e8d8';
    ctx.fillRect(Math.round(circCx - u * 0.4), Math.round(circCy - u * 0.2), u * 0.8, u * 0.8);
    ctx.restore();
  } else {
    const ringColor =
      roleIconKind === 'owner'
        ? '#facc15'
        : roleIconKind === 'shared'
          ? '#34d399'
          : '#94a3b8';

    ctx.fillStyle = 'rgba(19, 35, 54, 0.84)';
    ctx.beginPath();
    ctx.arc(circCx, circCy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    if (roleIconKind === 'owner') {
      ctx.fillStyle = '#fde047';
      const u = Math.max(2, Math.round(circleDia * 0.1));
      ctx.fillRect(Math.round(circCx - u * 2), Math.round(circCy + u * 0.2), u * 4, u * 1.2);
      ctx.fillRect(Math.round(circCx - u * 2), Math.round(circCy - u), u, u * 1.2);
      ctx.fillRect(Math.round(circCx - u * 0.5), Math.round(circCy - u * 1.3), u, u * 1.5);
      ctx.fillRect(Math.round(circCx + u), Math.round(circCy - u), u, u * 1.2);
    } else if (roleIconKind === 'shared') {
      ctx.fillStyle = '#6ee7b7';
      const u = Math.max(2, Math.round(circleDia * 0.1));
      ctx.fillRect(Math.round(circCx - u * 1.5), Math.round(circCy - u * 0.5), u * 3, u);
      ctx.fillRect(Math.round(circCx - u * 0.5), Math.round(circCy - u * 1.5), u, u * 3);
    } else {
      ctx.fillStyle = '#cbd5e1';
      ctx.translate(circCx, circCy);
      ctx.rotate(Math.PI / 4);
      const sq = Math.round(circleDia * 0.28);
      ctx.fillRect(-sq / 2, -sq / 2, sq, sq);
    }
    ctx.restore();
  }

  const textStartX = pillH + gap - 1;
  ctx.font = fontStr;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4.6;
  ctx.strokeStyle = '#070e18';
  const textY = cy + 0.5;
  ctx.strokeText(displayName, textStartX, textY);
  ctx.fillStyle =
    roleIconKind === 'admin'
      ? '#fde047'
      : roleIconKind === 'owner'
        ? '#fef08a'
        : roleIconKind === 'shared'
          ? '#a7f3d0'
          : '#ffffff';
  ctx.fillText(displayName, textStartX, textY);

  const result: PlayerTitleCacheEntry = {
    canvas: c,
    textOffsetCssX: 0,
    textCssWidth: pillW,
    iconCssHeight: pillH,
  };
  cache.set(cacheKey, result);
  return result;
}

export function getNameplateCanvas(
  cache: Map<string, HTMLCanvasElement>,
  name: string
): HTMLCanvasElement {
  const cacheKey = `np_aether_v3::${name}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  const c = document.createElement('canvas');
  const tmpCtx = c.getContext('2d')!;
  tmpCtx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  const textW = Math.ceil(tmpCtx.measureText(name).width);
  c.width = textW + 24;
  c.height = 34;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, COSMIC_AETHER_CANVAS.hullTop);
  grad.addColorStop(1, COSMIC_AETHER_CANVAS.hullBottom);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(1, 1, c.width - 2, c.height - 2, 10);
  ctx.fill();
  ctx.strokeStyle = COSMIC_AETHER_CANVAS.frostSpecular;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10, 4);
  ctx.lineTo(c.width - 10, 4);
  ctx.stroke();
  ctx.strokeStyle = COSMIC_AETHER_CANVAS.borderPrimary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(1.5, 1.5, c.width - 3, c.height - 3, 9);
  ctx.stroke();
  ctx.font = COSMIC_CANVAS_FONTS.display(24, 700);
  ctx.fillStyle = COSMIC_AETHER_CANVAS.textPrimary;
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 12, c.height / 2 + 1);
  cache.set(cacheKey, c);
  return c;
}

export function getSignBannerCanvas(
  cache: Map<string, HTMLCanvasElement>,
  text: string
): HTMLCanvasElement {
  const cacheKey = `sign2x_aether_v3::${text}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  const c = document.createElement('canvas');
  const tmpCtx = c.getContext('2d')!;
  const font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  tmpCtx.font = font;
  const maxLineW = 440;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (tmpCtx.measureText(candidate).width <= maxLineW || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);

  let widest = 0;
  for (const l of lines) {
    widest = Math.max(widest, Math.ceil(tmpCtx.measureText(l).width));
  }
  const lineH = 28;
  c.width = widest + 28;
  c.height = lines.length * lineH + 16;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, COSMIC_AETHER_CANVAS.hullTop);
  grad.addColorStop(1, COSMIC_AETHER_CANVAS.hullBottom);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(1, 1, c.width - 2, c.height - 2, 12);
  ctx.fill();
  ctx.strokeStyle = COSMIC_AETHER_CANVAS.frostSpecular;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(12, 4);
  ctx.lineTo(c.width - 12, 4);
  ctx.stroke();
  ctx.strokeStyle = COSMIC_AETHER_CANVAS.borderPrimary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(1.5, 1.5, c.width - 3, c.height - 3, 11);
  ctx.stroke();
  ctx.font = font;
  ctx.fillStyle = COSMIC_AETHER_CANVAS.textPrimary;
  lines.forEach((line, idx) => {
    ctx.fillText(line, 14, 28 + idx * lineH);
  });
  cache.set(cacheKey, c);
  return c;
}

export function drawEntrancePortalEntity(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  topY: number,
  cx: number,
  cy: number,
  nowMs: number,
  layer: 'back' | 'front',
  ptState: PortalTransitionViewState | null
) {
  const px = anchorX * TILE_SIZE - cx;
  const py = topY * TILE_SIZE - cy;
  const pw = TILE_SIZE;
  const ph = TILE_SIZE * 2;
  const centerX = px + pw * 0.5;
  const centerY = py + ph * 0.54;

  let surge = 0;
  if (ptState) {
    if (ptState.kind === 'enter') {
      surge = Math.sin(Math.min(1, ptState.progress) * Math.PI);
    } else {
      surge = Math.min(1, ptState.progress * 1.35);
    }
  }

  if (layer === 'back') {
    const openFactor = 0.68 + surge * 0.52;
    const spin = nowMs * (ptState ? 0.012 : 0.0042);
    ctx.save();
    // Clip swirling vortex strictly inside the sculpted hollow archway aperture (zero rectangular black fill box!)
    ctx.beginPath();
    ctx.moveTo(px + 11, py + ph - 10);
    ctx.lineTo(px + 11, py + 34);
    ctx.ellipse(centerX, py + 34, 19, 16, 0, Math.PI, 0, false);
    ctx.lineTo(px + pw - 11, py + ph - 10);
    ctx.closePath();
    ctx.clip();

    // Deep translucent cosmic portal energy veil inside aperture
    const rx = 18 * Math.min(1.22, openFactor);
    const ry = 42 * Math.min(1.18, openFactor);
    const vGrad = ctx.createRadialGradient(centerX, centerY, 2, centerX, centerY, ry);
    vGrad.addColorStop(0, surge > 0.3 ? 'rgba(240, 249, 255, 0.98)' : 'rgba(186, 230, 253, 0.90)');
    vGrad.addColorStop(0.32, 'rgba(56, 189, 248, 0.80)');
    vGrad.addColorStop(0.68, 'rgba(99, 102, 241, 0.58)');
    vGrad.addColorStop(1, 'rgba(15, 23, 42, 0.18)');
    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Multi-layer counter-rotating helical vortex arcs + orbiting aether motes
    for (let ring = 0; ring < 4; ring++) {
      const arcR = (0.28 + ring * 0.22) * openFactor;
      const startAng = spin * (ring % 2 === 0 ? 1.05 : -1.35) + ring * 1.65;
      ctx.strokeStyle =
        ring === 0
          ? 'rgba(240, 249, 255, 0.92)'
          : ring === 1
            ? 'rgba(56, 232, 216, 0.82)'
            : ring === 2
              ? 'rgba(129, 140, 248, 0.76)'
              : 'rgba(192, 132, 252, 0.68)';
      ctx.lineWidth = ring === 0 ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, 15 * arcR, 34 * arcR, 0, startAng, startAng + Math.PI * 1.25);
      ctx.stroke();

      // Orbiting vortex spark mote along the ring tip
      const mx = centerX + Math.cos(startAng) * 15 * arcR;
      const my = centerY + Math.sin(startAng) * 34 * arcR;
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(Math.round(mx - 1), Math.round(my - 1), 2, 2);
    }
    ctx.restore();

    // Draw sculpted backgroundless stone-and-aether archway frame over the clipped vortex
    ctx.drawImage(getEntrancePortalFrameSprite(), px, py, pw, ph);
    return;
  }

  // Front layer: only envelop the player with the front archway rim & swirling tendrils during active enter/leave transition
  if (!ptState) return;

  const frontFrameAlpha =
    ptState.kind === 'leave'
      ? Math.min(1, ptState.progress * 1.8)
      : Math.max(0, 1 - Math.max(0, (ptState.progress - 0.52) / 0.48));
  if (frontFrameAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = frontFrameAlpha;
    ctx.drawImage(getEntrancePortalFrameSprite(), px, py, pw, ph);
    ctx.restore();
  }

  if (surge > 0.08) {
    const spin = nowMs * 0.013;
    ctx.save();
    const envAlpha =
      ptState.kind === 'leave'
        ? Math.min(0.88, ptState.progress * 0.95)
        : Math.max(0, 0.65 * (1 - ptState.progress));
    ctx.strokeStyle = `rgba(103, 232, 249, ${envAlpha})`;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 2; i++) {
      const ang = spin + i * Math.PI;
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, 15 * (0.75 + surge * 0.35), 34 * (0.75 + surge * 0.3), 0, ang, ang + 1.9);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export interface MacroBobberEncounterFxParams {
  bobX: number;
  bobY: number;
  rodX: number;
  nowMs: number;
  macroBoost: number;
  isReeling: boolean;
  isDazed: boolean;
  isFishRun: boolean;
}

/**
 * Enhancement #4: World-Space Bobber Tension Splash & Daze Whirlpool rendered during the 2.4x macro zoom encounter.
 * - Active Tracking (REELING): Directional V-wake foaming splash & airborne water spray droplets opposite the rod pull.
 * - Daze / Reeler (DAZE_REELER): Swirling bioluminescent cyan-gold surface whirlpool eddy & rising stun bubbles around the bobber.
 */
export function drawMacroBobberEncounterFx(
  ctx: CanvasRenderingContext2D,
  params: MacroBobberEncounterFxParams
): void {
  const { bobX, bobY, rodX, nowMs, macroBoost, isReeling, isDazed, isFishRun } = params;
  if (macroBoost <= 0.05 || !isReeling) return;

  ctx.save();
  const surfaceY = bobY + 4;

  if (isDazed) {
    // Swirling Bioluminescent Surface Whirlpool Eddy around the exhausted bobber
    const spin = -nowMs * 0.0055; // Counterclockwise vortex matching CCW reeler!
    for (let arm = 0; arm < 3; arm++) {
      const armAngle = spin + (arm * Math.PI * 2) / 3;
      const rx = 20 + arm * 5;
      const ry = 7.5 + arm * 1.8;
      ctx.strokeStyle =
        arm === 0
          ? `rgba(253, 224, 71, ${(0.78 * macroBoost).toFixed(3)})`
          : arm === 1
            ? `rgba(56, 189, 248, ${(0.72 * macroBoost).toFixed(3)})`
            : `rgba(192, 132, 252, ${(0.62 * macroBoost).toFixed(3)})`;
      ctx.lineWidth = arm === 0 ? 1.9 : 1.4;
      ctx.beginPath();
      ctx.ellipse(bobX, surfaceY, rx, ry, 0, armAngle, armAngle + Math.PI * 1.18);
      ctx.stroke();

      // Pixel foam mote riding the whirlpool crest
      const fx = bobX + Math.cos(armAngle + 0.4) * rx;
      const fy = surfaceY + Math.sin(armAngle + 0.4) * ry;
      ctx.fillStyle = arm === 0 ? '#fef08a' : '#e0f2fe';
      ctx.fillRect(Math.round(fx - 1), Math.round(fy - 1), 2, 2);
    }

    // Rising underwater stun bubbles popping around bobber
    for (let b = 0; b < 5; b++) {
      const cycle = ((nowMs * 0.0022 + b * 0.21) % 1);
      const bx = bobX + Math.sin(nowMs * 0.004 + b * 1.7) * (10 + b * 2.5);
      const by = surfaceY + 6 - cycle * 15;
      ctx.fillStyle = b % 2 === 0 ? '#bae6fd' : '#fef08a';
      ctx.globalAlpha = Math.max(0, (1 - cycle) * 0.85 * macroBoost);
      ctx.fillRect(Math.round(bx), Math.round(by), 2, 2);
    }
    ctx.restore();
    return;
  }

  // Active Tracking: Directional tension V-wake & pixel water spray opposite the rod pull
  const pullDir = bobX >= rodX ? 1 : -1;
  const sprayColor = isFishRun ? '#fde047' : '#e0f2fe';
  const wakeColor = isFishRun
    ? `rgba(251, 191, 36, ${(0.78 * macroBoost).toFixed(3)})`
    : `rgba(125, 211, 252, ${(0.72 * macroBoost).toFixed(3)})`;

  // Foaming V-wake chevron behind bobber
  ctx.strokeStyle = wakeColor;
  ctx.lineWidth = isFishRun ? 2.0 : 1.5;
  const wakeSpread = isFishRun ? 18 : 13;
  ctx.beginPath();
  ctx.moveTo(bobX - pullDir * 3, surfaceY);
  ctx.lineTo(bobX + pullDir * wakeSpread, surfaceY - 5);
  ctx.moveTo(bobX - pullDir * 3, surfaceY + 1);
  ctx.lineTo(bobX + pullDir * wakeSpread, surfaceY + 5);
  ctx.stroke();

  // Airborne pixel splash droplets kicking up from line tension
  const dropletCount = isFishRun ? 6 : 4;
  for (let i = 0; i < dropletCount; i++) {
    const phase = ((nowMs * (isFishRun ? 0.0048 : 0.0034) + i * 0.27) % 1);
    const arcX = bobX + pullDir * (4 + phase * (isFishRun ? 18 : 12) + (i % 2) * 2);
    const arcY = surfaceY - Math.sin(phase * Math.PI) * (isFishRun ? 11 : 7) - (i % 3);
    ctx.globalAlpha = Math.max(0, (1 - phase * 0.85) * macroBoost);
    ctx.fillStyle = i === 0 ? '#ffffff' : sprayColor;
    ctx.fillRect(Math.round(arcX), Math.round(arcY), 2, 2);
  }
  ctx.restore();
}


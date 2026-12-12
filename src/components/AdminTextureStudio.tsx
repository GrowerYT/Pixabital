import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Eraser,
  FlipHorizontal2,
  Grid3x3,
  Layers,
  PackageSearch,
  PaintBucket,
  Pencil,
  Pipette,
  Redo2,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Upload,
} from 'lucide-react';
import { CATALOG, type ItemDefinition } from '../game/catalog.ts';
import { getAllCatalogItemsSorted } from '../game/catalogIndex.ts';
import { cloneGameConfig, type GameConfig } from '../game/config.ts';
import { getDefaultTileSprite, getItemIconUrl, getTileSprite } from '../game/pixelArt.ts';
import { hasLiveTextureOverride, subscribeTextureUpdates } from '../game/textureOverrides.ts';
import type { DeviceOrientation } from '../game/orientation.ts';
import { WindowCloseButton } from './WindowCloseButton.tsx';
import { AdminDrilldownSheet, useViewportMetrics } from './admin/AdminOverlayPrimitives.tsx';
import { resolveAdminInternalLayout } from './admin/adminWorkspaceLayout.ts';

export interface AdminTextureStudioProps {
  gameConfig: GameConfig;
  onSaveConfig: (cfg: GameConfig) => void;
  initialItemId?: number | null;
  orientation?: DeviceOrientation;
  embedded?: boolean;
  onBackToMenu: () => void;
  onClose: () => void;
}

type StudioTool = 'pencil' | 'eraser' | 'fill' | 'eyedropper';
type StudioFilter = 'all' | 'modified' | 'foreground' | 'farmable' | 'background' | 'interactive' | 'wearable' | 'tool';
type PreviewMode = '1x' | '2x' | '3x3';
type SurfacePresetId = 'metallic' | 'circuit' | 'cracks' | 'frost' | 'moss';

interface FilterAdjustments {
  hue: number; // -180..180
  saturation: number; // -100..100
  brightness: number; // -100..100
  contrast: number; // -100..100
}

const DEFAULT_FILTERS: FilterAdjustments = {
  hue: 0,
  saturation: 0,
  brightness: 0,
  contrast: 0,
};

const MAX_UNDO_STEPS = 40;

function nativeTexSizeFor(itemId: number): number {
  return (itemId >= 900 && itemId <= 939) || (itemId >= 1200 && itemId <= 1224) ? 32 : 30;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

function rgbaToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = clampByte(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    clampByte(hue2rgb(p, q, hn + 1 / 3) * 255),
    clampByte(hue2rgb(p, q, hn) * 255),
    clampByte(hue2rgb(p, q, hn - 1 / 3) * 255),
  ];
}

function applyFiltersToBuffer(
  source: Uint8ClampedArray,
  filters: FilterAdjustments
): Uint8ClampedArray {
  const isIdentity =
    filters.hue === 0 &&
    filters.saturation === 0 &&
    filters.brightness === 0 &&
    filters.contrast === 0;
  if (isIdentity) return new Uint8ClampedArray(source);

  const out = new Uint8ClampedArray(source.length);
  const contrastFactor =
    filters.contrast >= 0
      ? 1 + (filters.contrast / 100) * 1.4
      : 1 + (filters.contrast / 100) * 0.75;
  const brightOffset = (filters.brightness / 100) * 90;

  for (let i = 0; i < source.length; i += 4) {
    const a = source[i + 3];
    if (a === 0) {
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 0;
      continue;
    }
    let r = source[i];
    let g = source[i + 1];
    let b = source[i + 2];

    if (filters.hue !== 0 || filters.saturation !== 0) {
      const [h, s, l] = rgbToHsl(r, g, b);
      const nextH = (h + filters.hue + 360) % 360;
      const nextS = Math.max(0, Math.min(1, s * (1 + filters.saturation / 100)));
      [r, g, b] = hslToRgb(nextH, nextS, l);
    }

    r = (r - 128) * contrastFactor + 128 + brightOffset;
    g = (g - 128) * contrastFactor + 128 + brightOffset;
    b = (b - 128) * contrastFactor + 128 + brightOffset;

    out[i] = clampByte(r);
    out[i + 1] = clampByte(g);
    out[i + 2] = clampByte(b);
    out[i + 3] = a;
  }
  return out;
}

function extractPalette(pixels: Uint8ClampedArray, maxColors = 14): string[] {
  const freq = new Map<string, number>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const hex = rgbaToHex(pixels[i], pixels[i + 1], pixels[i + 2]);
    freq.set(hex, (freq.get(hex) ?? 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxColors)
    .map(([hex]) => hex);
}

function sampleSpriteToPixels(sprite: HTMLCanvasElement, size: number): Uint8ClampedArray {
  const tmp = document.createElement('canvas');
  tmp.width = size;
  tmp.height = size;
  const ctx = tmp.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(sprite, 0, 0, sprite.width, sprite.height, 0, 0, size, size);
  return new Uint8ClampedArray(ctx.getImageData(0, 0, size, size).data);
}

function pixelsToPngDataUrl(pixels: Uint8ClampedArray, size: number): string {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const imgData = new ImageData(new Uint8ClampedArray(pixels), size, size);
  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}

function blendPixel(
  buf: Uint8ClampedArray,
  size: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  alpha: number
) {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const idx = (y * size + x) * 4;
  if (buf[idx + 3] === 0) return;
  const inv = 1 - alpha;
  buf[idx] = clampByte(buf[idx] * inv + r * alpha);
  buf[idx + 1] = clampByte(buf[idx + 1] * inv + g * alpha);
  buf[idx + 2] = clampByte(buf[idx + 2] * inv + b * alpha);
}

function applyProceduralSurfacePreset(
  source: Uint8ClampedArray,
  size: number,
  preset: SurfacePresetId
): Uint8ClampedArray {
  const next = new Uint8ClampedArray(source);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      if (next[idx + 3] < 60) continue;

      if (preset === 'metallic') {
        const diag = (x + y) % size;
        if (diag >= 5 && diag <= 7) {
          blendPixel(next, size, x, y, 240, 250, 255, 0.34);
        } else if (diag === 13 || diag === 14) {
          blendPixel(next, size, x, y, 200, 225, 250, 0.2);
        }
        if (x === 1 || y === 1) {
          blendPixel(next, size, x, y, 224, 242, 254, 0.35);
        } else if (x === size - 2 || y === size - 2) {
          blendPixel(next, size, x, y, 15, 23, 42, 0.35);
        }
      } else if (preset === 'circuit') {
        const isLine =
          (y === Math.floor(size * 0.3) && x >= 3 && x <= size - 4) ||
          (y === Math.floor(size * 0.7) && x >= 5 && x <= size - 6) ||
          (x === Math.floor(size * 0.5) && y >= Math.floor(size * 0.3) && y <= Math.floor(size * 0.7));
        const isNode =
          (x === Math.floor(size * 0.25) && y === Math.floor(size * 0.3)) ||
          (x === Math.floor(size * 0.75) && y === Math.floor(size * 0.3)) ||
          (x === Math.floor(size * 0.5) && y === Math.floor(size * 0.7));
        if (isNode) {
          blendPixel(next, size, x, y, 167, 243, 208, 0.92);
        } else if (isLine) {
          blendPixel(next, size, x, y, 56, 189, 248, 0.75);
        }
      } else if (preset === 'cracks') {
        const faultA = Math.abs(x - y - 2) <= 0 && y >= 3 && y <= size - 6;
        const faultB = Math.abs(x + y - size + 3) <= 0 && y >= Math.floor(size * 0.35) && y <= size - 4;
        const branch = y === Math.floor(size * 0.52) && x >= 6 && x <= Math.floor(size * 0.55);
        if (faultA || faultB || branch) {
          blendPixel(next, size, x, y, 8, 12, 22, 0.78);
        }
      } else if (preset === 'frost') {
        const rimDist = Math.min(x, y, size - 1 - x, size - 1 - y);
        const hash = ((x * 73 + y * 137) % 19);
        if (rimDist <= 2 || (rimDist <= 4 && hash < 7)) {
          blendPixel(next, size, x, y, 186, 230, 253, rimDist <= 1 ? 0.65 : 0.42);
        }
        if (hash === 0 && x > 2 && y > 2 && x < size - 3 && y < size - 3) {
          blendPixel(next, size, x, y, 255, 255, 255, 0.75);
        }
      } else if (preset === 'moss') {
        const wave = Math.floor(Math.sin(x * 0.65) * 2 + 4);
        const hash = (x * 41 + y * 83) % 13;
        if (y <= wave || (y <= wave + 3 && hash < 5)) {
          const isLight = hash % 2 === 0;
          blendPixel(next, size, x, y, isLight ? 74 : 22, isLight ? 222 : 163, isLight ? 128 : 74, 0.72);
        }
      }
    }
  }
  return next;
}

export const AdminTextureStudio: React.FC<AdminTextureStudioProps> = ({
  gameConfig,
  onSaveConfig,
  initialItemId = null,
  orientation = 'landscape',
  embedded = false,
  onBackToMenu,
  onClose,
}) => {
  const { width: viewportWidth, height: viewportHeight } = useViewportMetrics();
  const internalLayout = useMemo(
    () => resolveAdminInternalLayout(orientation, viewportWidth, viewportHeight),
    [orientation, viewportWidth, viewportHeight]
  );
  const useMasterDetail = internalLayout.useMasterDetailSplit;
  const [activeSheet, setActiveSheet] = useState<'items' | 'fx' | null>(null);
  const [texRev, setTexRev] = useState(0);

  useEffect(() => {
    if (useMasterDetail) {
      setActiveSheet(null);
    }
  }, [useMasterDetail]);

  useEffect(() => {
    return subscribeTextureUpdates(() => setTexRev((r) => r + 1));
  }, []);

  const allItems = useMemo<ItemDefinition[]>(() => {
    return getAllCatalogItemsSorted().filter(
      (item) => item.id !== 0 && item.category !== 'misc'
    );
  }, []);

  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<StudioFilter>('all');
  const [selectedItemId, setSelectedItemId] = useState<number>(() => {
    if (initialItemId && CATALOG[initialItemId]) return initialItemId;
    return allItems.find((i) => i.id === 500)?.id ?? allItems[0]?.id ?? 500;
  });

  const selectedItem = CATALOG[selectedItemId] ?? allItems[0];
  const texSize = nativeTexSizeFor(selectedItemId);

  // Pixel buffer + undo/redo stack
  const [pixels, setPixels] = useState<Uint8ClampedArray>(() => new Uint8ClampedArray(texSize * texSize * 4));
  const [undoStack, setUndoStack] = useState<Uint8ClampedArray[]>([]);
  const [redoStack, setRedoStack] = useState<Uint8ClampedArray[]>([]);
  const [filters, setFilters] = useState<FilterAdjustments>(DEFAULT_FILTERS);
  const [dirty, setDirty] = useState(false);

  // Drawing controls
  const [tool, setTool] = useState<StudioTool>('pencil');
  const [colorHex, setColorHex] = useState('#38bdf8');
  const [mirrorX, setMirrorX] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showOnionSkin, setShowOnionSkin] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('3x3');
  const [notice, setNotice] = useState<string | null>(null);

  const editorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const packImportRef = useRef<HTMLInputElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastCellRef = useRef<{ x: number; y: number } | null>(null);
  const strokeStartPixelsRef = useRef<Uint8ClampedArray | null>(null);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Load selected item's live sprite into editor buffer whenever selection changes
  useEffect(() => {
    const size = nativeTexSizeFor(selectedItemId);
    const liveSprite = getTileSprite(selectedItemId);
    const sampled = sampleSpriteToPixels(liveSprite, size);
    setPixels(sampled);
    setUndoStack([]);
    setRedoStack([]);
    setFilters(DEFAULT_FILTERS);
    setDirty(false);
    const pal = extractPalette(sampled, 1);
    if (pal[0]) setColorHex(pal[0]);
  }, [selectedItemId]);

  const effectivePixels = useMemo(
    () => applyFiltersToBuffer(pixels, filters),
    [pixels, filters]
  );

  const itemPalette = useMemo(() => extractPalette(pixels, 14), [pixels]);

  const hasFiltersActive =
    filters.hue !== 0 ||
    filters.saturation !== 0 ||
    filters.brightness !== 0 ||
    filters.contrast !== 0;

  const isSelectedModified = Boolean(
    gameConfig.itemOverrides?.[selectedItemId]?.textureOverride ||
      hasLiveTextureOverride(selectedItemId)
  );

  const modifiedCount = useMemo(() => {
    let count = 0;
    const overrides = gameConfig.itemOverrides ?? {};
    for (const ov of Object.values(overrides)) {
      if (ov?.textureOverride?.dataUrl) count += 1;
    }
    return count;
  }, [gameConfig.itemOverrides]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems.filter((item) => {
      if (filterCat === 'modified') {
        if (!gameConfig.itemOverrides?.[item.id]?.textureOverride) return false;
      } else if (filterCat !== 'all' && item.category !== filterCat) {
        return false;
      }
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || String(item.id).includes(q);
    });
  }, [allItems, filterCat, gameConfig.itemOverrides, search]);

  // Render zoomed pixel editor canvas
  useEffect(() => {
    const canvas = editorCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const displayPx = canvas.width;
    const cellPx = displayPx / texSize;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, displayPx, displayPx);

    // Checkerboard transparency backdrop
    const check = Math.max(6, Math.round(cellPx / 2));
    for (let y = 0; y < displayPx; y += check) {
      for (let x = 0; x < displayPx; x += check) {
        ctx.fillStyle = ((Math.floor(x / check) + Math.floor(y / check)) % 2 === 0)
          ? '#0b162c'
          : '#11213f';
        ctx.fillRect(x, y, check, check);
      }
    }

    // Optional onion-skin default sprite reference underneath
    if (showOnionSkin) {
      const defSprite = getDefaultTileSprite(selectedItemId);
      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.drawImage(defSprite, 0, 0, defSprite.width, defSprite.height, 0, 0, displayPx, displayPx);
      ctx.restore();
    }

    // Draw active filtered pixel buffer (guard against transient 30x30 <-> 32x32 size swap)
    if (effectivePixels.length === texSize * texSize * 4) {
      const off = document.createElement('canvas');
      off.width = texSize;
      off.height = texSize;
      const octx = off.getContext('2d')!;
      octx.putImageData(new ImageData(new Uint8ClampedArray(effectivePixels), texSize, texSize), 0, 0);
      ctx.drawImage(off, 0, 0, texSize, texSize, 0, 0, displayPx, displayPx);
    }

    // Optional subtle pixel gridlines
    if (showGrid) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < texSize; i++) {
        const pos = Math.round(i * cellPx) + 0.5;
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, displayPx);
        ctx.moveTo(0, pos);
        ctx.lineTo(displayPx, pos);
      }
      ctx.stroke();
    }

    // Optional vertical symmetry axis indicator
    if (mirrorX) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      const mid = Math.round(displayPx / 2) + 0.5;
      ctx.moveTo(mid, 0);
      ctx.lineTo(mid, displayPx);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [effectivePixels, mirrorX, selectedItemId, showGrid, showOnionSkin, texSize]);

  // Render live 1x / 2x / 3x3 tiled preview
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle cosmic backdrop
    ctx.fillStyle = '#071022';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (effectivePixels.length !== texSize * texSize * 4) return;
    const off = document.createElement('canvas');
    off.width = texSize;
    off.height = texSize;
    const octx = off.getContext('2d')!;
    octx.putImageData(new ImageData(new Uint8ClampedArray(effectivePixels), texSize, texSize), 0, 0);

    if (previewMode === '1x') {
      const s = 48;
      const ox = Math.floor((canvas.width - s) / 2);
      const oy = Math.floor((canvas.height - s) / 2);
      ctx.drawImage(off, 0, 0, texSize, texSize, ox, oy, s, s);
    } else if (previewMode === '2x') {
      const s = 96;
      const ox = Math.floor((canvas.width - s) / 2);
      const oy = Math.floor((canvas.height - s) / 2);
      ctx.drawImage(off, 0, 0, texSize, texSize, ox, oy, s, s);
    } else {
      const tile = 44;
      const total = tile * 3;
      const ox = Math.floor((canvas.width - total) / 2);
      const oy = Math.floor((canvas.height - total) / 2);
      for (let gy = 0; gy < 3; gy++) {
        for (let gx = 0; gx < 3; gx++) {
          ctx.drawImage(off, 0, 0, texSize, texSize, ox + gx * tile, oy + gy * tile, tile, tile);
        }
      }
    }
  }, [effectivePixels, previewMode, texSize, activeSheet, useMasterDetail]);

  const pushUndoSnapshot = useCallback((snapshot: Uint8ClampedArray) => {
    setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_STEPS - 1)), new Uint8ClampedArray(snapshot)]);
    setRedoStack([]);
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-(MAX_UNDO_STEPS - 1)), new Uint8ClampedArray(pixels)]);
      setPixels(last);
      setDirty(true);
      return prev.slice(0, -1);
    });
  }, [pixels]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-(MAX_UNDO_STEPS - 1)), new Uint8ClampedArray(pixels)]);
      setPixels(next);
      setDirty(true);
      return prev.slice(0, -1);
    });
  }, [pixels]);

  const paintCellOnBuffer = useCallback(
    (buf: Uint8ClampedArray, x: number, y: number, activeTool: StudioTool, rgba: [number, number, number, number]) => {
      const stamp = (px: number, py: number) => {
        if (px < 0 || py < 0 || px >= texSize || py >= texSize) return;
        const idx = (py * texSize + px) * 4;
        if (activeTool === 'eraser') {
          buf[idx] = 0;
          buf[idx + 1] = 0;
          buf[idx + 2] = 0;
          buf[idx + 3] = 0;
        } else {
          buf[idx] = rgba[0];
          buf[idx + 1] = rgba[1];
          buf[idx + 2] = rgba[2];
          buf[idx + 3] = 255;
        }
      };
      stamp(x, y);
      if (mirrorX) {
        stamp(texSize - 1 - x, y);
      }
    },
    [mirrorX, texSize]
  );

  const floodFillBuffer = useCallback(
    (source: Uint8ClampedArray, startX: number, startY: number, fillRgba: [number, number, number, number]) => {
      if (startX < 0 || startY < 0 || startX >= texSize || startY >= texSize) return source;
      const next = new Uint8ClampedArray(source);
      const startIdx = (startY * texSize + startX) * 4;
      const tr = next[startIdx];
      const tg = next[startIdx + 1];
      const tb = next[startIdx + 2];
      const ta = next[startIdx + 3];
      if (tr === fillRgba[0] && tg === fillRgba[1] && tb === fillRgba[2] && ta === fillRgba[3]) {
        return source;
      }

      const queue: Array<[number, number]> = [[startX, startY]];
      const visited = new Uint8Array(texSize * texSize);
      while (queue.length > 0) {
        const [cx, cy] = queue.pop()!;
        if (cx < 0 || cy < 0 || cx >= texSize || cy >= texSize) continue;
        const flat = cy * texSize + cx;
        if (visited[flat]) continue;
        const idx = flat * 4;
        if (
          next[idx] !== tr ||
          next[idx + 1] !== tg ||
          next[idx + 2] !== tb ||
          next[idx + 3] !== ta
        ) {
          continue;
        }
        visited[flat] = 1;
        next[idx] = fillRgba[0];
        next[idx + 1] = fillRgba[1];
        next[idx + 2] = fillRgba[2];
        next[idx + 3] = fillRgba[3];
        queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
      return next;
    },
    [texSize]
  );

  const getCellFromPointerEvent = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } | null => {
    const canvas = editorCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * texSize);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * texSize);
    if (x < 0 || y < 0 || x >= texSize || y >= texSize) return null;
    return { x, y };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cell = getCellFromPointerEvent(e);
    if (!cell) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'eyedropper') {
      const idx = (cell.y * texSize + cell.x) * 4;
      if (effectivePixels[idx + 3] > 0) {
        setColorHex(rgbaToHex(effectivePixels[idx], effectivePixels[idx + 1], effectivePixels[idx + 2]));
        setTool('pencil');
      }
      return;
    }

    if (tool === 'fill') {
      const rgba = hexToRgba(colorHex);
      pushUndoSnapshot(pixels);
      const filled = floodFillBuffer(pixels, cell.x, cell.y, rgba);
      setPixels(filled);
      setDirty(true);
      return;
    }

    isDrawingRef.current = true;
    lastCellRef.current = cell;
    strokeStartPixelsRef.current = new Uint8ClampedArray(pixels);
    const rgba = hexToRgba(colorHex);
    setPixels((prev) => {
      const next = new Uint8ClampedArray(prev);
      paintCellOnBuffer(next, cell.x, cell.y, tool, rgba);
      return next;
    });
    setDirty(true);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const cell = getCellFromPointerEvent(e);
    if (!cell) return;
    const prevCell = lastCellRef.current ?? cell;
    lastCellRef.current = cell;
    const rgba = hexToRgba(colorHex);

    // Bresenham line interpolation so fast drag strokes are continuous
    setPixels((prev) => {
      const next = new Uint8ClampedArray(prev);
      let x0 = prevCell.x;
      let y0 = prevCell.y;
      const x1 = cell.x;
      const y1 = cell.y;
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      while (true) {
        paintCellOnBuffer(next, x0, y0, tool, rgba);
        if (x0 === x1 && y0 === y1) break;
        const e2 = err * 2;
        if (e2 > -dy) {
          err -= dy;
          x0 += sx;
        }
        if (e2 < dx) {
          err += dx;
          y0 += sy;
        }
      }
      return next;
    });
    setDirty(true);
  };

  const handleCanvasPointerUp = () => {
    if (isDrawingRef.current && strokeStartPixelsRef.current) {
      pushUndoSnapshot(strokeStartPixelsRef.current);
    }
    isDrawingRef.current = false;
    lastCellRef.current = null;
    strokeStartPixelsRef.current = null;
  };

  const handleBakeFilters = () => {
    if (!hasFiltersActive) return;
    pushUndoSnapshot(pixels);
    setPixels(effectivePixels);
    setFilters(DEFAULT_FILTERS);
    setDirty(true);
    flashNotice('Baked color/filter adjustments into pixel layer');
  };

  const handleApplySurfacePreset = (preset: SurfacePresetId, label: string) => {
    pushUndoSnapshot(pixels);
    const stamped = applyProceduralSurfacePreset(pixels, texSize, preset);
    setPixels(stamped);
    setDirty(true);
    flashNotice(`Applied ${label} surface preset`);
  };

  const handlePngUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const tmp = document.createElement('canvas');
        tmp.width = texSize;
        tmp.height = texSize;
        const ctx = tmp.getContext('2d')!;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, texSize, texSize);
        ctx.drawImage(img, 0, 0, texSize, texSize);
        pushUndoSnapshot(pixels);
        setPixels(new Uint8ClampedArray(ctx.getImageData(0, 0, texSize, texSize).data));
        setFilters(DEFAULT_FILTERS);
        setDirty(true);
        flashNotice(`Imported ${file.name} (${texSize}×${texSize} crisp nearest-neighbor)`);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleApplyLive = () => {
    const dataUrl = pixelsToPngDataUrl(effectivePixels, texSize);
    const nextCfg = cloneGameConfig(gameConfig);
    nextCfg.itemOverrides[selectedItemId] = {
      ...(nextCfg.itemOverrides[selectedItemId] ?? {}),
      textureOverride: {
        dataUrl,
        width: texSize,
        height: texSize,
        updatedAt: Date.now(),
      },
    };
    onSaveConfig(nextCfg);
    setPixels(effectivePixels);
    setFilters(DEFAULT_FILTERS);
    setDirty(false);
    flashNotice(`Synced live texture for ${selectedItem?.name ?? `#${selectedItemId}`} to all players`);
  };

  const handleResetToDefault = () => {
    const defSprite = getDefaultTileSprite(selectedItemId);
    const defaultPixels = sampleSpriteToPixels(defSprite, texSize);
    pushUndoSnapshot(pixels);
    setPixels(defaultPixels);
    setFilters(DEFAULT_FILTERS);
    setDirty(false);

    if (gameConfig.itemOverrides?.[selectedItemId]?.textureOverride) {
      const nextCfg = cloneGameConfig(gameConfig);
      const ov = { ...(nextCfg.itemOverrides[selectedItemId] ?? {}) };
      delete ov.textureOverride;
      if (Object.keys(ov).length === 0) {
        delete nextCfg.itemOverrides[selectedItemId];
      } else {
        nextCfg.itemOverrides[selectedItemId] = ov;
      }
      onSaveConfig(nextCfg);
      flashNotice(`Restored default texture for ${selectedItem?.name ?? `#${selectedItemId}`}`);
    } else {
      flashNotice('Reverted unsaved canvas edits to default art');
    }
  };

  const handleExportPack = () => {
    const pack: Record<number, { dataUrl: string; width: number; height: number; updatedAt: number }> = {};
    for (const [idStr, ov] of Object.entries(gameConfig.itemOverrides ?? {})) {
      if (ov?.textureOverride?.dataUrl) {
        pack[Number(idStr)] = ov.textureOverride;
      }
    }
    const blob = new Blob([JSON.stringify({ format: 'alteria-texture-pack-v1', textures: pack }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alteria-textures-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice(`Exported ${Object.keys(pack).length} live texture override(s)`);
  };

  const handleImportPack = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const textures = parsed?.textures;
        if (!textures || typeof textures !== 'object') {
          flashNotice('Invalid texture pack JSON');
          return;
        }
        const nextCfg = cloneGameConfig(gameConfig);
        let applied = 0;
        for (const [idStr, entry] of Object.entries(textures)) {
          const id = Number(idStr);
          const tex = entry as { dataUrl?: string; width?: number; height?: number };
          if (!CATALOG[id] || typeof tex?.dataUrl !== 'string' || !tex.dataUrl.startsWith('data:image/png;base64,')) {
            continue;
          }
          nextCfg.itemOverrides[id] = {
            ...(nextCfg.itemOverrides[id] ?? {}),
            textureOverride: {
              dataUrl: tex.dataUrl,
              width: Number(tex.width) || nativeTexSizeFor(id),
              height: Number(tex.height) || nativeTexSizeFor(id),
              updatedAt: Date.now(),
            },
          };
          applied += 1;
        }
        onSaveConfig(nextCfg);
        flashNotice(`Imported & synced ${applied} texture(s) live`);
      } catch {
        flashNotice('Could not parse texture pack JSON');
      }
    };
    reader.readAsText(file);
  };

  const FILTER_TABS: Array<{ id: StudioFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'modified', label: `Edited (${modifiedCount})` },
    { id: 'foreground', label: 'Blocks' },
    { id: 'farmable', label: 'Farmables' },
    { id: 'background', label: 'Walls' },
    { id: 'interactive', label: 'Interactive' },
    { id: 'wearable', label: 'Wearables' },
    { id: 'tool', label: 'Tools' },
  ];

  const SURFACE_PRESETS: Array<{ id: SurfacePresetId; label: string }> = [
    { id: 'metallic', label: 'Metallic Sheen' },
    { id: 'circuit', label: 'Neon Circuit' },
    { id: 'cracks', label: 'Weathered Cracks' },
    { id: 'frost', label: 'Cryo Frost' },
    { id: 'moss', label: 'Mossy Overgrowth' },
  ];

  const itemPickerContent = (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="p-2 border-b border-[#25446b] space-y-1.5 shrink-0">
        <div className="relative">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7c9fc4]" />
          <input
            type="text"
            data-testid="texture-studio-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item or ID..."
            className="hud-input w-full pl-7 pr-2 py-1 text-[11px]"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {FILTER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterCat(t.id)}
              className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                filterCat === t.id
                  ? 'bg-[#38bdf8]/22 text-[#7dd3fc] border-[#38bdf8]'
                  : 'bg-[#081224] text-[#96b7d8] border-[#25446b] hover:text-[#ecf6ff]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
        {filteredItems.map((item) => {
          const active = item.id === selectedItemId;
          const modified = Boolean(gameConfig.itemOverrides?.[item.id]?.textureOverride);
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`texture-item-${item.id}`}
              onClick={() => {
                setSelectedItemId(item.id);
                if (!useMasterDetail) {
                  setActiveSheet(null);
                }
              }}
              className={`w-full px-2 py-1.5 min-h-[38px] rounded-[7px] flex items-center gap-2 text-left border cursor-pointer transition-colors ${
                active
                  ? 'bg-[#15315c] border-[#38bdf8] text-[#ecf6ff]'
                  : 'bg-[#081224]/70 border-transparent hover:border-[#2c537e] text-[#c7dff7]'
              }`}
            >
              <img
                src={getItemIconUrl(item.id)}
                alt={item.name}
                className="w-6 h-6 object-contain pixelated shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold truncate">{item.name}</div>
                <div className="alteria-type-numeric text-[9px] text-[#7c9fc4]">#{item.id}</div>
              </div>
              {modified && (
                <span
                  className="w-2 h-2 rounded-full bg-[#f5b942] shrink-0"
                  title="Has Live Texture Override"
                />
              )}
            </button>
          );
        })}
        {filteredItems.length === 0 && (
          <div className="p-4 text-center text-[11px] text-[#7c9fc4]">
            No matching items.
          </div>
        )}
      </div>
    </div>
  );

  const fxToolsContent = (
    <div className="p-2.5 flex flex-col gap-2.5">
      {/* Seamless Tiled Preview */}
      <div className="p-2 rounded-[8px] bg-[#081224] border border-[#25446b] space-y-2">
        <div className="flex items-center justify-between">
          <span className="alteria-type-control text-[11px] uppercase text-[#96b7d8]">
            Live Preview
          </span>
          <div className="flex items-center gap-1">
            {(['1x', '2x', '3x3'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPreviewMode(m)}
                className={`px-1.5 py-0.5 rounded-[4px] alteria-type-numeric text-[10px] border cursor-pointer ${
                  previewMode === m
                    ? 'bg-[#0284c7] text-white border-[#7dd3fc]'
                    : 'bg-[#0e1c36] text-[#96b7d8] border-[#25446b]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-center">
          <canvas
            ref={previewCanvasRef}
            width={156}
            height={156}
            className="w-[144px] h-[144px] rounded-[6px] border border-[#25446b] pixelated"
          />
        </div>
      </div>

      {/* Parametric Color & Filter Sliders */}
      <div className="p-2 rounded-[8px] bg-[#081224] border border-[#25446b] space-y-2">
        <div className="flex items-center justify-between">
          <span className="alteria-type-control text-[11px] uppercase text-[#96b7d8]">
            Color &amp; Filter
          </span>
          {hasFiltersActive && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleBakeFilters}
                className="px-1.5 py-0.5 rounded-[4px] text-[9px] font-bold uppercase bg-[#38bdf8]/20 text-[#7dd3fc] border border-[#38bdf8]/50 cursor-pointer"
              >
                Bake
              </button>
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="px-1.5 py-0.5 rounded-[4px] text-[9px] font-bold uppercase bg-[#132548] text-[#96b7d8] border border-[#2c537e] cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}
        </div>

        {(
          [
            { key: 'hue', label: 'Hue', min: -180, max: 180, unit: '°' },
            { key: 'saturation', label: 'Saturation', min: -100, max: 100, unit: '%' },
            { key: 'brightness', label: 'Brightness', min: -100, max: 100, unit: '%' },
            { key: 'contrast', label: 'Contrast', min: -100, max: 100, unit: '%' },
          ] as const
        ).map(({ key, label, min, max, unit }) => (
          <div key={key} className="space-y-0.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-[#c7dff7] font-medium">{label}</span>
              <span className="alteria-type-numeric text-[#7dd3fc]">
                {filters[key] > 0 ? `+${filters[key]}` : filters[key]}
                {unit}
              </span>
            </div>
            <input
              type="range"
              data-testid={`texture-slider-${key}`}
              min={min}
              max={max}
              value={filters[key]}
              onChange={(e) => {
                const val = Number(e.target.value);
                setFilters((prev) => ({ ...prev, [key]: val }));
                setDirty(true);
              }}
              className="w-full accent-[#38bdf8] cursor-pointer h-2"
            />
          </div>
        ))}
      </div>

      {/* Surface Overlay Presets */}
      <div className="p-2 rounded-[8px] bg-[#081224] border border-[#25446b] space-y-1.5">
        <span className="alteria-type-control text-[11px] uppercase text-[#96b7d8] block">
          Surface Presets
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {SURFACE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`texture-preset-${p.id}`}
              onClick={() => handleApplySurfacePreset(p.id, p.label)}
              className="px-2 py-1.5 rounded-[5px] text-[10px] font-semibold bg-[#101f3d] hover:bg-[#162d57] text-[#d4e8fb] border border-[#2c537e] hover:border-[#38bdf8] cursor-pointer text-left truncate"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* PNG Upload */}
      <div className="p-2 rounded-[8px] bg-[#081224] border border-[#25446b] space-y-1.5">
        <button
          type="button"
          data-testid="texture-upload-png-btn"
          onClick={() => fileInputRef.current?.click()}
          className="w-full min-h-[36px] px-2.5 py-1.5 rounded-[6px] alteria-type-control text-[11px] uppercase bg-[#132548] hover:bg-[#1a3360] text-[#7dd3fc] border border-[#38bdf8]/50 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Upload size={12} />
          Upload PNG ({texSize}×{texSize})
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-testid="admin-texture-studio"
      data-orientation={orientation}
      data-layout-mode={internalLayout.mode}
      data-tex-rev={texRev}
      className="relative flex flex-col h-full w-full bg-[#091326] text-[#ecf6ff] select-none overflow-hidden rounded-[8px]"
    >
      {/* Hidden PNG Upload Input (always mounted for both Landscape pane & Portrait FX sheet) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        onChange={handlePngUpload}
        className="hidden"
      />

      {/* Single Clean Window Header */}
      <div className="px-3 py-2 bg-[#0e1c36]/95 border-b border-[#2c537e] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {!embedded && (
            <button
              type="button"
              data-testid="texture-studio-back-btn"
              onClick={onBackToMenu}
              className="px-2 py-1 rounded-[6px] alteria-type-control text-[11px] uppercase bg-[#132548] text-[#7dd3fc] border border-[#38bdf8]/45 hover:bg-[#1a3360] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft size={12} />
              Tools Hub
            </button>
          )}
          <Sparkles size={15} className="text-[#f5b942] shrink-0" />
          <span className="alteria-type-heading text-xs uppercase text-[#ecf6ff] truncate">
            Texture Studio
          </span>
          <span className="alteria-type-numeric text-[10px] text-[#96b7d8] truncate">
            · {selectedItem?.name} (#{selectedItemId} · {texSize}×{texSize})
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleExportPack}
            className="px-2 py-1 rounded-[6px] alteria-type-control text-[10px] uppercase bg-[#132548] text-[#96b7d8] hover:text-[#ecf6ff] border border-[#2c537e] hover:border-[#38bdf8]/60 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="Export all live custom textures as JSON pack"
          >
            <Download size={11} />
            <span className="hidden sm:inline">Export Pack</span>
          </button>
          <button
            type="button"
            onClick={() => packImportRef.current?.click()}
            className="px-2 py-1 rounded-[6px] alteria-type-control text-[10px] uppercase bg-[#132548] text-[#96b7d8] hover:text-[#ecf6ff] border border-[#2c537e] hover:border-[#38bdf8]/60 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="Import a JSON texture pack and sync live"
          >
            <Upload size={11} />
            <span className="hidden sm:inline">Import Pack</span>
          </button>
          <input
            ref={packImportRef}
            type="file"
            accept="application/json"
            onChange={handleImportPack}
            className="hidden"
          />
          {!embedded && (
            <WindowCloseButton
              size="sm"
              testId="texture-studio-close-btn"
              ariaLabel="Close Texture Studio"
              onClick={onClose}
            />
          )}
        </div>
      </div>

      {/* Inline Status Notice */}
      {notice && (
        <div
          data-testid="texture-studio-notice"
          className="px-3 py-1.5 bg-[#34d399]/16 border-b border-[#34d399]/45 text-[#6ee7b7] text-[11px] font-medium shrink-0"
        >
          {notice}
        </div>
      )}

      {/* Main Studio Workspace: 3-Pane Master-Detail (Landscape) vs Canvas-First Stage + Drill-Down Sheets (Portrait) */}
      <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
        {/* LEFT PANE (Landscape Master-Detail only) */}
        {useMasterDetail && (
          <div className="w-56 lg:w-60 border-r border-[#2c537e] bg-[#0b172e]/90 flex flex-col shrink-0 min-h-0">
            {itemPickerContent}
          </div>
        )}

        {/* CENTER / PRIMARY STAGE: Interactive Pixel Canvas & Drawing Tools (ALWAYS MOUNTED) */}
        <div className="flex-1 min-w-0 flex flex-col items-center justify-between p-2.5 sm:p-3 gap-2 overflow-y-auto">
          {/* Portrait / Narrow Drill-Down Launch Bar */}
          {!useMasterDetail && (
            <div className="w-full max-w-[440px] flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="texture-open-items-sheet"
                onClick={() => setActiveSheet('items')}
                className="flex-1 min-h-[40px] px-2.5 py-1.5 rounded-[8px] bg-[#0e1c36] hover:bg-[#152a4f] border border-[#38bdf8]/60 text-[#ecf6ff] flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <img
                    src={getItemIconUrl(selectedItemId)}
                    alt={selectedItem?.name ?? 'Item'}
                    className="w-5 h-5 object-contain pixelated shrink-0"
                  />
                  <span className="text-[11px] font-bold truncate">
                    {selectedItem?.name ?? `#${selectedItemId}`}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#7dd3fc] shrink-0">
                  <PackageSearch size={12} />
                  Items
                </span>
              </button>
              <button
                type="button"
                data-testid="texture-open-fx-sheet"
                onClick={() => setActiveSheet('fx')}
                className={`min-h-[40px] px-3 py-1.5 rounded-[8px] border text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  hasFiltersActive
                    ? 'bg-[#3b2506]/85 border-[#f5b942] text-[#fde68a]'
                    : 'bg-[#0e1c36] hover:bg-[#152a4f] border-[#2c537e] text-[#7dd3fc]'
                }`}
              >
                <SlidersHorizontal size={13} />
                <span>Colors &amp; FX</span>
              </button>
            </div>
          )}

          {/* Drawing Tool Bar */}
          <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-1.5 p-1.5 rounded-[8px] bg-[#0e1c36] border border-[#2c537e] shrink-0">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'pencil', icon: Pencil, label: 'Pencil' },
                  { id: 'eraser', icon: Eraser, label: 'Eraser' },
                  { id: 'fill', icon: PaintBucket, label: 'Flood Fill' },
                  { id: 'eyedropper', icon: Pipette, label: 'Eyedropper' },
                ] as const
              ).map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`texture-tool-${id}`}
                  onClick={() => setTool(id)}
                  title={label}
                  className={`${useMasterDetail ? 'p-1.5' : 'p-2 min-w-[36px] min-h-[36px] flex items-center justify-center'} rounded-[6px] border cursor-pointer transition-colors ${
                    tool === id
                      ? 'bg-[#0284c7] text-white border-[#7dd3fc]'
                      : 'bg-[#081224] text-[#96b7d8] border-[#25446b] hover:text-[#ecf6ff]'
                  }`}
                >
                  <Icon size={14} />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMirrorX((v) => !v)}
                title="Horizontal Symmetry Mirror"
                className={`${useMasterDetail ? 'p-1.5' : 'p-2 min-w-[36px] min-h-[36px] flex items-center justify-center'} rounded-[6px] border cursor-pointer transition-colors ${
                  mirrorX
                    ? 'bg-[#38bdf8]/22 text-[#7dd3fc] border-[#38bdf8]'
                    : 'bg-[#081224] text-[#96b7d8] border-[#25446b] hover:text-[#ecf6ff]'
                }`}
              >
                <FlipHorizontal2 size={14} />
              </button>
              <button
                type="button"
                onClick={() => setShowGrid((v) => !v)}
                title="Toggle Pixel Grid"
                className={`${useMasterDetail ? 'p-1.5' : 'p-2 min-w-[36px] min-h-[36px] flex items-center justify-center'} rounded-[6px] border cursor-pointer transition-colors ${
                  showGrid
                    ? 'bg-[#38bdf8]/22 text-[#7dd3fc] border-[#38bdf8]'
                    : 'bg-[#081224] text-[#96b7d8] border-[#25446b] hover:text-[#ecf6ff]'
                }`}
              >
                <Grid3x3 size={14} />
              </button>
              <button
                type="button"
                onClick={() => setShowOnionSkin((v) => !v)}
                title="Onion-Skin Default Art Reference"
                className={`${useMasterDetail ? 'p-1.5' : 'p-2 min-w-[36px] min-h-[36px] flex items-center justify-center'} rounded-[6px] border cursor-pointer transition-colors ${
                  showOnionSkin
                    ? 'bg-[#f5b942]/22 text-[#fde68a] border-[#f5b942]'
                    : 'bg-[#081224] text-[#96b7d8] border-[#25446b] hover:text-[#ecf6ff]'
                }`}
              >
                <Layers size={14} />
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Undo"
                className={`${useMasterDetail ? 'p-1.5' : 'p-2 min-w-[36px] min-h-[36px] flex items-center justify-center'} rounded-[6px] border bg-[#081224] text-[#96b7d8] border-[#25446b] hover:text-[#ecf6ff] disabled:opacity-35 cursor-pointer`}
              >
                <Undo2 size={14} />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo"
                className={`${useMasterDetail ? 'p-1.5' : 'p-2 min-w-[36px] min-h-[36px] flex items-center justify-center'} rounded-[6px] border bg-[#081224] text-[#96b7d8] border-[#25446b] hover:text-[#ecf6ff] disabled:opacity-35 cursor-pointer`}
              >
                <Redo2 size={14} />
              </button>
            </div>
          </div>

          {/* Interactive Pixel Canvas (Maximized in Portrait, balanced in Landscape) */}
          <div className="p-2 rounded-[10px] bg-[#071022] border border-[#36628f] shadow-inner shrink-0">
            <canvas
              ref={editorCanvasRef}
              width={360}
              height={360}
              data-testid="texture-studio-canvas"
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`block pixelated cursor-crosshair touch-none rounded-[6px] ${
                useMasterDetail
                  ? internalLayout.isShortLandscape
                    ? 'w-[240px] h-[240px]'
                    : 'w-[280px] h-[280px] lg:w-[330px] lg:h-[330px]'
                  : 'w-[min(80vw,310px)] h-[min(80vw,310px)]'
              }`}
            />
          </div>

          {/* Active Color + Auto-Extracted Item Palette */}
          <div className="w-full max-w-[440px] p-2 rounded-[8px] bg-[#0e1c36] border border-[#2c537e] flex items-center gap-2 flex-wrap shrink-0">
            <label className="flex items-center gap-1.5 text-[10px] font-semibold text-[#96b7d8] cursor-pointer shrink-0">
              <input
                type="color"
                value={colorHex}
                onChange={(e) => {
                  setColorHex(e.target.value);
                  if (tool === 'eraser' || tool === 'eyedropper') setTool('pencil');
                }}
                className="w-7 h-7 rounded border border-[#38bdf8] bg-transparent cursor-pointer"
              />
              <span className="alteria-type-numeric uppercase">{colorHex}</span>
            </label>
            <div className="flex items-center gap-1.5 flex-wrap flex-1">
              {itemPalette.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setColorHex(hex);
                    if (tool === 'eraser' || tool === 'eyedropper') setTool('pencil');
                  }}
                  title={hex}
                  style={{ backgroundColor: hex }}
                  className={`${useMasterDetail ? 'w-5 h-5' : 'w-6 h-6'} rounded-[4px] border cursor-pointer transition-transform ${
                    colorHex.toLowerCase() === hex.toLowerCase()
                      ? 'border-white scale-110'
                      : 'border-[#071022] hover:scale-105'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT PANE (Landscape Master-Detail only): Live Preview, Sliders, Surface Presets & PNG Upload */}
        {useMasterDetail && (
          <div className="w-64 lg:w-72 border-l border-[#2c537e] bg-[#0b172e]/90 overflow-y-auto shrink-0">
            {fxToolsContent}
          </div>
        )}
      </div>

      {/* Bottom Live Sync Action Footer */}
      <div className="px-3 py-2 bg-[#0c182f]/95 border-t border-[#2c537e] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="text-[11px] text-[#96b7d8] min-w-0 truncate">
          {dirty || hasFiltersActive
            ? 'Unsaved edits ready to sync live across world tiles & UI icons.'
            : isSelectedModified
            ? 'Live custom texture active across server.'
            : 'Using built-in default item artwork.'}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="texture-reset-default-btn"
            onClick={handleResetToDefault}
            className="min-h-[34px] px-3 py-1.5 rounded-[7px] alteria-type-control text-xs uppercase bg-[#132548] text-[#fca5a5] border border-[#f87171]/55 hover:bg-[#1f2937] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw size={13} />
            Reset
          </button>
          <button
            type="button"
            data-testid="texture-apply-live-btn"
            onClick={handleApplyLive}
            className="min-h-[34px] px-4 py-1.5 rounded-[7px] alteria-type-control text-xs uppercase bg-gradient-to-b from-[#10b981] to-[#047857] text-[#ecfdf5] border border-[#6ee7b7] hover:brightness-110 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save size={13} />
            Apply Live
          </button>
        </div>
      </div>

      {/* PORTRAIT / NARROW DRILL-DOWN OVERLAY SHEETS (Never unmount or reset canvas buffer) */}
      {!useMasterDetail && (
        <>
          <AdminDrilldownSheet
            open={activeSheet === 'items'}
            title="Select Item Texture"
            subtitle={`${filteredItems.length} catalog items · ${modifiedCount} live overrides`}
            icon={<PackageSearch size={14} className="text-[#38bdf8]" />}
            maxHeightClass={internalLayout.sheetMaxHeightClass}
            testId="texture-items-sheet"
            onClose={() => setActiveSheet(null)}
          >
            {itemPickerContent}
          </AdminDrilldownSheet>

          <AdminDrilldownSheet
            open={activeSheet === 'fx'}
            title="Live Preview, Color & FX"
            subtitle={`${selectedItem?.name ?? `#${selectedItemId}`} · ${texSize}×${texSize}`}
            icon={<SlidersHorizontal size={14} className="text-[#f5b942]" />}
            maxHeightClass={internalLayout.sheetMaxHeightClass}
            testId="texture-fx-sheet"
            onClose={() => setActiveSheet(null)}
          >
            {fxToolsContent}
          </AdminDrilldownSheet>
        </>
      )}
    </div>
  );
};

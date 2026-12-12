import { CATALOG, ITEM_IDS } from './catalog.ts';
import type { GameConfig } from './config.ts';

/**
 * Interactive objects placed on the background plane that MUST remain crisp,
 * opaque, and visually distinct rather than recessed into the passive wall layer.
 */
const INTERACTIVE_BACKGROUND_IDS = new Set<number>([
  ITEM_IDS.PIXOBYTE_DIGICHANGE, // 158
  ITEM_IDS.GP_DOOR,             // 505
  ITEM_IDS.GP_DUNGEON_DOOR,     // 531
  557,                          // Vaultbox
  ITEM_IDS.GUESTBOOK,           // 566
  ITEM_IDS.FISH_ARCHIVE,        // 567
  ITEM_IDS.MANNEQUIN,           // 571
  1112,                         // Airlock Bulkhead Door
  ITEM_IDS.STONE_FURNACE,       // 120 (if ever placed in bg)
]);

/**
 * Transparent or standalone architectural blocks that should keep crisp individual frames
 * rather than merging their outer borders with neighbors.
 */
const NON_JOINING_SOLID_IDS = new Set<number>([
  ITEM_IDS.GP_GLASS_PANE,       // 506
  ITEM_IDS.GP_WINDOW,           // 525
  ITEM_IDS.GP_GLASS_BLOCK,      // 527
  ITEM_IDS.SCIFI_REACTOR_CUBE,  // 1119 (Single-chunk standalone block)
  ITEM_IDS.SCIFI_SUPPLY_CRATE,  // 1120 (Single-chunk standalone block)
  ITEM_IDS.MODERN_STEEL_GIRDER,   // 1150 (Standalone framed I-beam block)
  ITEM_IDS.MODERN_CORTEN_PLATE,   // 1152 (Standalone bolted steel plate)
  ITEM_IDS.MODERN_REBAR_CONCRETE, // 1154 (Standalone chamfered bunker module)
  ITEM_IDS.MODERN_HAZARD_CURB,    // 1159 (Standalone precast hazard bumper)
  ITEM_IDS.MATTERAGEN_BOTANICAL,   // 551
  ITEM_IDS.MATTERAGEN_GEOMINERAL,  // 552
  ITEM_IDS.MATTERAGEN_LUMINESCENT, // 553
  ITEM_IDS.MATTERAGEN_ARCANE,      // 554
  ITEM_IDS.MATTERAGEN_COSMIC,      // 555
  ITEM_IDS.ATM_MACHINE,            // 556
  ITEM_IDS.SCENIC_MODULATOR,       // 560
  ITEM_IDS.DISPLAY_BLOCK,          // 565
  ITEM_IDS.ENTRANCE_PORTAL,
]);

/**
 * Transparent solid blocks designed to merge 4-way seamlessly into panoramic glass windows.
 */
const SEAMLESS_TRANSPARENT_SOLID_IDS = new Set<number>([
  ITEM_IDS.SCIFI_VIEWGLASS,      // 1104
  ITEM_IDS.MODERN_CURTAIN_GLASS, // 1158
]);

/**
 * Jump-through platforms designed to fuse seamlessly along their left and right edges
 * into continuous walkways/bridges while keeping top deck and bottom edges crisp.
 */
const HORIZONTAL_JOIN_PLATFORM_IDS = new Set<number>([
  ITEM_IDS.SCIFI_HOVER_PLATFORM, // 1113
  ITEM_IDS.SCIFI_HOLO_CATWALK,   // 1114
  ITEM_IDS.SCIFI_GRATE_DECK,     // 1131
  ITEM_IDS.SCIFI_MAGRAIL_BRIDGE, // 1132
]);

export type TileJoinMode = '4-way' | 'horizontal' | 'none';

/**
 * Returns true for any non-interactive background wall block (both existing and future
 * additions with `category === 'background'`). Such walls always render recessed on the
 * background plane with consistent reduced opacity, cool depth tint, and cast shadows.
 */
export function isRecessedBackgroundWall(itemId: number): boolean {
  if (!itemId || itemId === ITEM_IDS.AIR || itemId === ITEM_IDS.BG_SKY) return false;
  const def = CATALOG[itemId];
  if (!def || def.category !== 'background') return false;
  if (INTERACTIVE_BACKGROUND_IDS.has(itemId)) return false;
  return true;
}

/**
 * Classifies how a tile merges with matching neighbors on the specified layer:
 * - '4-way': solid continuous blocks and recessed background walls
 * - 'horizontal': mergable platforms that connect left/right into continuous bridges
 * - 'none': single-chunk blocks, decorative props, signs, doors, machines, and transparent panes
 */
export function getTileJoinMode(itemId: number, layer: 'fg' | 'bg'): TileJoinMode {
  if (!itemId || itemId === ITEM_IDS.AIR || itemId === ITEM_IDS.BG_SKY) return 'none';
  const def = CATALOG[itemId];
  if (!def) return 'none';

  if (layer === 'bg') {
    return isRecessedBackgroundWall(itemId) ? '4-way' : 'none';
  }

  if (def.collision === 'platform' && HORIZONTAL_JOIN_PLATFORM_IDS.has(itemId)) {
    return 'horizontal';
  }

  if (def.collision !== 'solid') return 'none';
  if (def.category !== 'foreground' && def.category !== 'farmable') return 'none';
  if (NON_JOINING_SOLID_IDS.has(itemId)) return 'none';
  if (def.transparent && !SEAMLESS_TRANSPARENT_SOLID_IDS.has(itemId)) return 'none';
  return '4-way';
}

/**
 * Returns a join-group key for tiles whose outer borders should seamlessly combine when
 * placed adjacent to a matching tile on the same layer, or `null` for standalone props,
 * single-chunk blocks, doors, machines, locks, signs, and non-merging platforms.
 */
export function getTileJoinGroup(itemId: number, layer: 'fg' | 'bg'): string | null {
  const mode = getTileJoinMode(itemId, layer);
  if (mode === 'none') return null;

  if (layer === 'bg') {
    return `bg:${itemId}`;
  }
  if (mode === 'horizontal') {
    return `fg-plat:${itemId}`;
  }

  // Natural topsoil/dirt family joins seamlessly between Grass and Dirt
  if (itemId === ITEM_IDS.GP_DIRT || itemId === ITEM_IDS.GP_GRASS) {
    return 'fg:soil_earth';
  }
  return `fg:${itemId}`;
}

// ============================================================================
// Live Texture Override Registry (synced across world tiles, atlas & UI icons)
// ============================================================================

const overrideUrls = new Map<number, string>();
const overrideCanvases = new Map<number, HTMLCanvasElement>();
const textureListeners = new Set<() => void>();
const cacheInvalidators = new Set<(itemIds?: number[]) => void>();
let textureRevision = 0;

function notifyTextureChange(changedIds?: number[]): void {
  textureRevision += 1;
  for (const invalidator of cacheInvalidators) {
    try {
      invalidator(changedIds);
    } catch {
      // ignore cache invalidation errors
    }
  }
  for (const listener of textureListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

export function registerTextureCacheInvalidator(fn: (itemIds?: number[]) => void): () => void {
  cacheInvalidators.add(fn);
  return () => {
    cacheInvalidators.delete(fn);
  };
}

/**
 * Broadcasts a texture refresh when built-in async sprite assets (e.g. enhanced Matteragen
 * Generator PNGs) finish decoding so world chunks, tile atlas, and UI icons update live.
 */
export function notifyExternalSpriteReady(itemIds: number[]): void {
  if (itemIds.length === 0) return;
  notifyTextureChange(itemIds);
}

export function subscribeTextureUpdates(listener: () => void): () => void {
  textureListeners.add(listener);
  return () => {
    textureListeners.delete(listener);
  };
}

export function getTextureRevision(): number {
  return textureRevision;
}

export function hasLiveTextureOverride(itemId: number): boolean {
  return overrideUrls.has(itemId);
}

export function getLiveTextureOverrideUrl(itemId: number): string | undefined {
  return overrideUrls.get(itemId);
}

export function getLiveTextureOverrideCanvas(itemId: number): HTMLCanvasElement | null {
  return overrideCanvases.get(itemId) ?? null;
}

export function clearLiveTextureOverrides(): void {
  const prevIds = Array.from(overrideUrls.keys());
  overrideUrls.clear();
  overrideCanvases.clear();
  if (prevIds.length > 0) {
    notifyTextureChange(prevIds);
  }
}

/**
 * Synchronizes the client's live offscreen texture override canvases with `GameConfig.itemOverrides`.
 * Automatically invalidates sprite caches, shared tile atlas slots, terrain chunks, and React icons
 * whenever an Admin saves or resets a texture in the Admin Texture Studio.
 */
export function syncLiveTextureOverrides(config?: GameConfig | null): void {
  const nextEntries = new Map<number, { dataUrl: string; width: number; height: number }>();
  const overrides = config?.itemOverrides;
  if (overrides && typeof overrides === 'object') {
    for (const [key, ov] of Object.entries(overrides)) {
      const id = Number(key);
      const tex = ov?.textureOverride;
      if (
        Number.isFinite(id) &&
        tex &&
        typeof tex.dataUrl === 'string' &&
        tex.dataUrl.startsWith('data:image/png;base64,')
      ) {
        nextEntries.set(id, {
          dataUrl: tex.dataUrl,
          width: Math.max(8, Math.min(64, Math.round(Number(tex.width) || 30))),
          height: Math.max(8, Math.min(64, Math.round(Number(tex.height) || 30))),
        });
      }
    }
  }

  const removedIds: number[] = [];
  for (const existingId of Array.from(overrideUrls.keys())) {
    if (!nextEntries.has(existingId)) {
      overrideUrls.delete(existingId);
      overrideCanvases.delete(existingId);
      removedIds.push(existingId);
    }
  }

  const changedIds: number[] = [...removedIds];
  const pendingLoads: Array<{ id: number; dataUrl: string; width: number; height: number }> = [];

  for (const [id, entry] of nextEntries.entries()) {
    const prevUrl = overrideUrls.get(id);
    if (prevUrl === entry.dataUrl && (typeof document === 'undefined' || overrideCanvases.has(id))) {
      continue;
    }
    overrideUrls.set(id, entry.dataUrl);
    changedIds.push(id);
    if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
      pendingLoads.push({ id, ...entry });
    }
  }

  if (removedIds.length > 0 || (typeof document === 'undefined' && changedIds.length > 0)) {
    notifyTextureChange(changedIds);
  }

  for (const job of pendingLoads) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      // Guard against stale async load if the override changed or was cleared before onload fired
      if (overrideUrls.get(job.id) !== job.dataUrl) return;
      const canvas = document.createElement('canvas');
      canvas.width = job.width;
      canvas.height = job.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      overrideCanvases.set(job.id, canvas);
      notifyTextureChange([job.id]);
    };
    img.src = job.dataUrl;
  }
}

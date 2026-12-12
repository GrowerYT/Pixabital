/**
 * Shared Offscreen Tile Sprite Atlas
 *
 * Packs individual procedurally-generated tile sprites into a shared
 * 1920×1920 offscreen canvas (60×60px native tile slots → up to 1,024 tiles per atlas page)
 * so the Canvas2D backend binds ONE texture at full native 60×60 tile resolution
 * without any 60→32→60 downscale distortion.
 */

export interface AtlasRegion {
  canvas: HTMLCanvasElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const ATLAS_CELL_SIZE = 60;
const ATLAS_COLS = 32;
const ATLAS_ROWS = 32;
const ATLAS_CAPACITY = ATLAS_COLS * ATLAS_ROWS;

export class TileSpriteAtlas {
  private pages: HTMLCanvasElement[] = [];
  private pageCtxs: CanvasRenderingContext2D[] = [];
  private regions = new Map<number, AtlasRegion>();
  private itemSlots = new Map<number, number>();
  private nextSlot = 0;

  private ensurePage(pageIdx: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
    if (typeof document === 'undefined') return null;
    while (this.pages.length <= pageIdx) {
      const canvas = document.createElement('canvas');
      canvas.width = ATLAS_COLS * ATLAS_CELL_SIZE;
      canvas.height = ATLAS_ROWS * ATLAS_CELL_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = false;
      this.pages.push(canvas);
      this.pageCtxs.push(ctx);
    }
    return { canvas: this.pages[pageIdx], ctx: this.pageCtxs[pageIdx] };
  }

  /**
   * Returns a cached atlas region for `itemId`, lazily packing `sourceSprite`
   * into the shared offscreen atlas on first request (or reusing its slot after invalidation).
   */
  getOrPack(itemId: number, getSourceSprite: (id: number) => HTMLCanvasElement): AtlasRegion | null {
    const existing = this.regions.get(itemId);
    if (existing) return existing;
    if (typeof document === 'undefined') return null;

    let slot = this.itemSlots.get(itemId);
    if (slot === undefined) {
      slot = this.nextSlot;
      this.itemSlots.set(itemId, slot);
      this.nextSlot += 1;
    }
    const pageIdx = Math.floor(slot / ATLAS_CAPACITY);
    const localSlot = slot % ATLAS_CAPACITY;
    const col = localSlot % ATLAS_COLS;
    const row = Math.floor(localSlot / ATLAS_COLS);
    const page = this.ensurePage(pageIdx);
    if (!page) return null;

    const src = getSourceSprite(itemId);
    const sx = col * ATLAS_CELL_SIZE;
    const sy = row * ATLAS_CELL_SIZE;
    page.ctx.clearRect(sx, sy, ATLAS_CELL_SIZE, ATLAS_CELL_SIZE);
    const needsSmoothDownscale = src.width > ATLAS_CELL_SIZE || src.height > ATLAS_CELL_SIZE;
    page.ctx.imageSmoothingEnabled = needsSmoothDownscale;
    if (needsSmoothDownscale) {
      page.ctx.imageSmoothingQuality = 'high';
    }
    page.ctx.drawImage(src, 0, 0, src.width, src.height, sx, sy, ATLAS_CELL_SIZE, ATLAS_CELL_SIZE);
    page.ctx.imageSmoothingEnabled = false;

    const region: AtlasRegion = {
      canvas: page.canvas,
      sx,
      sy,
      sw: ATLAS_CELL_SIZE,
      sh: ATLAS_CELL_SIZE,
    };
    this.regions.set(itemId, region);
    return region;
  }

  drawTile(
    ctx: CanvasRenderingContext2D,
    itemId: number,
    dx: number,
    dy: number,
    size: number,
    getSourceSprite: (id: number) => HTMLCanvasElement
  ): void {
    const region = this.getOrPack(itemId, getSourceSprite);
    if (region) {
      ctx.drawImage(region.canvas, region.sx, region.sy, region.sw, region.sh, dx, dy, size, size);
    } else {
      ctx.drawImage(getSourceSprite(itemId), dx, dy, size, size);
    }
  }

  invalidateItem(itemId: number): void {
    this.regions.delete(itemId);
  }

  clear(): void {
    this.pages = [];
    this.pageCtxs = [];
    this.regions.clear();
    this.itemSlots.clear();
    this.nextSlot = 0;
  }

  get packedCount(): number {
    return this.regions.size;
  }
}

export const sharedTileAtlas = new TileSpriteAtlas();

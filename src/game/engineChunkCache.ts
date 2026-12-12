/**
 * Dirty-Chunk Terrain Cache (16×16 tiles per offscreen canvas)
 *
 * Static background and foreground blocks are baked into offscreen chunk canvases
 * and blitted in ~4-6 drawImage calls per frame instead of 250-600 individual
 * tile draw calls. Only the affected chunk is re-baked when a tile changes.
 */

export const TERRAIN_CHUNK_TILES = 16;

interface CachedChunk {
  cx: number;
  cy: number;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dirty: boolean;
}

export class TerrainChunkCache {
  private chunks = new Map<string, CachedChunk>();
  private worldSignature = '';
  private tileSize: number;

  constructor(tileSize: number) {
    this.tileSize = tileSize;
  }

  private key(cx: number, cy: number): string {
    return `${cx},${cy}`;
  }

  /**
   * Resets all cached chunks whenever the world identity or dimensions change.
   */
  syncWorld(worldName: string, width: number, height: number): void {
    const sig = `${worldName}:${width}x${height}`;
    if (sig !== this.worldSignature) {
      this.worldSignature = sig;
      this.invalidateAll();
    }
  }

  /**
   * Marks the chunk containing `(tx, ty)` and its 4 cardinal neighbor tiles as dirty
   * so 4-way seamless tile borders and foreground-to-wall cast shadows stay accurate
   * even across chunk boundaries.
   */
  markTileDirty(tx: number, ty: number): void {
    this.markRegionDirty(tx - 1, ty - 1, tx + 1, ty + 1);
  }

  markRegionDirty(minTx: number, minTy: number, maxTx: number, maxTy: number): void {
    const cx0 = Math.floor(minTx / TERRAIN_CHUNK_TILES);
    const cy0 = Math.floor(minTy / TERRAIN_CHUNK_TILES);
    const cx1 = Math.floor(maxTx / TERRAIN_CHUNK_TILES);
    const cy1 = Math.floor(maxTy / TERRAIN_CHUNK_TILES);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const entry = this.chunks.get(this.key(cx, cy));
        if (entry) {
          entry.dirty = true;
        }
      }
    }
  }

  invalidateAll(): void {
    for (const chunk of this.chunks.values()) {
      chunk.dirty = true;
    }
  }

  dispose(): void {
    this.chunks.clear();
    this.worldSignature = '';
  }

  private getOrCreateChunk(cx: number, cy: number): CachedChunk | null {
    if (typeof document === 'undefined') return null;
    const k = this.key(cx, cy);
    let chunk = this.chunks.get(k);
    if (!chunk) {
      const canvas = document.createElement('canvas');
      canvas.width = TERRAIN_CHUNK_TILES * this.tileSize;
      canvas.height = TERRAIN_CHUNK_TILES * this.tileSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = false;
      chunk = { cx, cy, canvas, ctx, dirty: true };
      this.chunks.set(k, chunk);
    }
    return chunk;
  }

  /**
   * Blits all visible static terrain chunks into `targetCtx`, lazily re-baking
   * any dirty chunks within the visible camera rectangle.
   *
   * Returns `false` if running in a headless environment without offscreen canvases
   * so callers can seamlessly fall back to direct tile drawing.
   */
  renderVisibleChunks(
    targetCtx: CanvasRenderingContext2D,
    worldWidth: number,
    worldHeight: number,
    minTx: number,
    maxTx: number,
    minTy: number,
    maxTy: number,
    camX: number,
    camY: number,
    bakeTile: (chunkCtx: CanvasRenderingContext2D, tx: number, ty: number, localX: number, localY: number) => void
  ): boolean {
    if (typeof document === 'undefined') return false;

    const minCx = Math.max(0, Math.floor(minTx / TERRAIN_CHUNK_TILES));
    const maxCx = Math.min(
      Math.floor((worldWidth - 1) / TERRAIN_CHUNK_TILES),
      Math.floor(maxTx / TERRAIN_CHUNK_TILES)
    );
    const minCy = Math.max(0, Math.floor(minTy / TERRAIN_CHUNK_TILES));
    const maxCy = Math.min(
      Math.floor((worldHeight - 1) / TERRAIN_CHUNK_TILES),
      Math.floor(maxTy / TERRAIN_CHUNK_TILES)
    );

    const chunkPx = TERRAIN_CHUNK_TILES * this.tileSize;

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const chunk = this.getOrCreateChunk(cx, cy);
        if (!chunk) return false;

        if (chunk.dirty) {
          chunk.ctx.clearRect(0, 0, chunkPx, chunkPx);
          const startTx = cx * TERRAIN_CHUNK_TILES;
          const endTx = Math.min(worldWidth - 1, startTx + TERRAIN_CHUNK_TILES - 1);
          const startTy = cy * TERRAIN_CHUNK_TILES;
          const endTy = Math.min(worldHeight - 1, startTy + TERRAIN_CHUNK_TILES - 1);

          for (let ty = startTy; ty <= endTy; ty++) {
            const localY = (ty - startTy) * this.tileSize;
            for (let tx = startTx; tx <= endTx; tx++) {
              const localX = (tx - startTx) * this.tileSize;
              bakeTile(chunk.ctx, tx, ty, localX, localY);
            }
          }
          chunk.dirty = false;
        }

        const worldPxX = cx * chunkPx - camX;
        const worldPxY = cy * chunkPx - camY;
        targetCtx.drawImage(chunk.canvas, worldPxX, worldPxY);
      }
    }
    return true;
  }
}

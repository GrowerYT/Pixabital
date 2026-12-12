/**
 * Lightweight zero-GC Object Pool for transient Canvas2D visual effects
 * (break particles, floating damage/XP texts, drag-brush trails).
 */
export class ObjectPool<T> {
  private freeList: T[] = [];
  private readonly factory: () => T;
  private readonly maxSize: number;

  constructor(factory: () => T, maxSize = 256) {
    this.factory = factory;
    this.maxSize = maxSize;
  }

  acquire(): T {
    return this.freeList.pop() ?? this.factory();
  }

  release(item: T): void {
    if (this.freeList.length < this.maxSize) {
      this.freeList.push(item);
    }
  }

  clear(): void {
    this.freeList.length = 0;
  }
}

/**
 * In-place compaction helper for active effect arrays paired with an ObjectPool.
 * Avoids allocating a new array via `.filter()` every animation frame.
 */
export function compactActiveList<T>(
  list: T[],
  keep: (item: T) => boolean,
  pool?: ObjectPool<T>
): void {
  let writeIdx = 0;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (keep(item)) {
      list[writeIdx++] = item;
    } else if (pool) {
      pool.release(item);
    }
  }
  list.length = writeIdx;
}

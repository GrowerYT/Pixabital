import fs from 'node:fs';
import type { WorldSummary } from '../src/game/network.ts';
import type { WorldState } from '../src/game/worldGen.ts';

/**
 * Core system worlds that stay resident in RAM for zero-latency hub joins.
 */
export const PINNED_RESIDENT_WORLDS = new Set<string>([
  'START',
  'NEXUS',
  'DWELLER',
  'FISHING',
  'STATION',
  'TRADE',
  'FARM',
]);

/**
 * In-memory World Directory summary cache with dirty invalidation.
 * Eliminates repeated `fs.readdirSync` + `fs.statSync` + full world hydration
 * on every `/api/worlds` request and join/leave broadcast.
 */
export class WorldsSummaryCache {
  private cached: WorldSummary[] | null = null;
  private cachedAt = 0;
  private readonly ttlMs: number;

  constructor(ttlMs = 30_000) {
    this.ttlMs = ttlMs;
  }

  get(nowMs = Date.now()): WorldSummary[] | null {
    if (!this.cached) return null;
    if (nowMs - this.cachedAt > this.ttlMs) {
      this.cached = null;
      return null;
    }
    return this.cached;
  }

  set(summaries: WorldSummary[], nowMs = Date.now()): WorldSummary[] {
    this.cached = summaries;
    this.cachedAt = nowMs;
    return summaries;
  }

  invalidate(): void {
    this.cached = null;
  }
}

/**
 * Builds a WorldSummary directly from an unloaded world JSON file on disk
 * without hydrating a full LiveWorld (tile arrays, fluid frontier, drops) into RAM.
 */
export function readWorldSummaryFromDisk(filePath: string, fallbackName: string): WorldSummary | null {
  try {
    const stat = fs.statSync(filePath);
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<WorldState>;
    if (!raw || raw.worldKind === 'mine_shaft' || raw.worldKind === 'rift') {
      return null;
    }
    const guestIds = Array.isArray(raw.worldLock?.guests)
      ? raw.worldLock!.guests.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
    return {
      name: typeof raw.name === 'string' && raw.name ? raw.name : fallbackName,
      playerCount: 0,
      ownerName: raw.worldLock?.ownerName ?? null,
      ownerId: raw.worldLock?.ownerId ?? null,
      guestIds,
      publicAccess: raw.worldLock ? Boolean(raw.worldLock.publicAccess) : true,
      worldKind: raw.worldKind ?? 'standard',
      lastSeen: stat.mtimeMs,
      width: raw.width,
      height: raw.height,
      isPersonalRealm: Boolean(raw.isPersonalRealm),
      worldLevel: raw.worldLevel ?? 1,
      worldXp: raw.worldXp ?? 0,
    };
  } catch {
    return null;
  }
}

/**
 * Evicts empty, idle, non-pinned worlds from RAM after flushing any dirty edits.
 */
export function evictIdleWorldsFromMemory<
  TLive extends {
    state: WorldState;
    players: Map<string, unknown>;
    dirty: boolean;
    lastActiveAt?: number;
  },
>(
  worlds: Map<string, TLive>,
  saveWorld: (live: TLive) => void,
  options?: { idleMs?: number; nowMs?: number }
): number {
  const idleMs = options?.idleMs ?? 10 * 60 * 1000;
  const nowMs = options?.nowMs ?? Date.now();
  let evicted = 0;

  for (const [name, live] of Array.from(worlds.entries())) {
    if (PINNED_RESIDENT_WORLDS.has(name)) continue;
    if (live.state.worldKind === 'mine_shaft') continue;
    if (live.players.size > 0) continue;
    const lastActive = live.lastActiveAt ?? 0;
    if (lastActive > 0 && nowMs - lastActive < idleMs) continue;

    if (live.dirty) {
      saveWorld(live);
    }
    worlds.delete(name);
    evicted += 1;
  }
  return evicted;
}

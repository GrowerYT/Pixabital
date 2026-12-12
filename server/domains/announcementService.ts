import fs from 'node:fs';
import {
  canManageAnnouncements,
  DEFAULT_ANNOUNCEMENTS,
  enforceSingleFrontPageFeature,
  filterPublicAnnouncements,
  getAnnouncementStatus,
  isAnnouncementExpired,
  isAnnouncementPubliclyVisible,
  normalizeAnnouncementOrder,
  reorderAnnouncementInList,
  sanitizeAnnouncementInput,
  type AnnouncementBroadcastBanner,
  type AnnouncementManageOptions,
  type AnnouncementStatus,
  type GameAnnouncement,
} from '../../src/game/announcements.ts';
import type { UserRole } from '../../src/game/network.ts';

export interface AnnouncementPersistenceEnvelope {
  items: GameAnnouncement[];
  revision: number;
  updatedAt: number;
  initializedByAdmin: boolean;
}

export interface AnnouncementPersistenceDeps {
  filePath: string;
  isSqlConfigured: () => boolean;
  syncSql: (key: string, value: Record<string, unknown>) => Promise<void> | void;
}

export type AnnouncementManageResult =
  | {
      ok: true;
      announcements: GameAnnouncement[];
      publicAnnouncements: GameAnnouncement[];
      notice: string;
      broadcastBanner?: AnnouncementBroadcastBanner;
      changedAnnouncement?: GameAnnouncement;
      deletedId?: string;
    }
  | { ok: false; message: string };

const MAX_STORED_ANNOUNCEMENTS = 40;

function cloneDefaults(): GameAnnouncement[] {
  return normalizeAnnouncementOrder(DEFAULT_ANNOUNCEMENTS.map((a) => ({ ...a })));
}

function areItemsEqualToDefaults(items: readonly GameAnnouncement[]): boolean {
  if (items.length !== DEFAULT_ANNOUNCEMENTS.length) return false;
  return DEFAULT_ANNOUNCEMENTS.every(
    (def, i) => items[i]?.id === def.id && items[i]?.updatedAt === def.updatedAt
  );
}

/**
 * Parses either a new AnnouncementPersistenceEnvelope or a legacy GameAnnouncement[] array.
 */
export function parseAnnouncementEnvelope(raw: unknown): AnnouncementPersistenceEnvelope | null {
  if (!raw) return null;

  if (Array.isArray(raw)) {
    const items = normalizeAnnouncementOrder(
      raw.filter((item): item is GameAnnouncement => Boolean(item && typeof item === 'object' && typeof (item as GameAnnouncement).id === 'string'))
    ).slice(0, MAX_STORED_ANNOUNCEMENTS);
    const maxUpdated = items.reduce((m, a) => Math.max(m, Number(a.updatedAt) || 0), 0);
    const isLegacyCustomized = items.length > 0 && !areItemsEqualToDefaults(items);
    return {
      items,
      revision: isLegacyCustomized ? 1 : 0,
      updatedAt: maxUpdated,
      initializedByAdmin: isLegacyCustomized,
    };
  }

  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (!Array.isArray(obj.items)) return null;
    const items = normalizeAnnouncementOrder(
      obj.items.filter(
        (item): item is GameAnnouncement =>
          Boolean(item && typeof item === 'object' && typeof (item as GameAnnouncement).id === 'string')
      )
    ).slice(0, MAX_STORED_ANNOUNCEMENTS);

    const revision = Number.isFinite(Number(obj.revision))
      ? Math.max(0, Math.floor(Number(obj.revision)))
      : items.length > 0 && !areItemsEqualToDefaults(items)
        ? 1
        : 0;
    const updatedAt = Number.isFinite(Number(obj.updatedAt))
      ? Math.max(0, Math.floor(Number(obj.updatedAt)))
      : items.reduce((m, a) => Math.max(m, Number(a.updatedAt) || 0), 0);
    const initializedByAdmin =
      typeof obj.initializedByAdmin === 'boolean'
        ? obj.initializedByAdmin
        : revision > 0 || (items.length > 0 && !areItemsEqualToDefaults(items));

    return {
      items,
      revision,
      updatedAt,
      initializedByAdmin,
    };
  }

  return null;
}

/**
 * Determines whether a persisted remote DB envelope should supersede local container state.
 * Guarantees cold-boot defaults NEVER overwrite or block real admin-saved DB announcements.
 */
export function shouldPreferRemoteEnvelope(
  local: AnnouncementPersistenceEnvelope,
  remote: AnnouncementPersistenceEnvelope
): boolean {
  if (!local.initializedByAdmin && remote.initializedByAdmin) return true;
  if (local.initializedByAdmin && !remote.initializedByAdmin) return false;
  if (remote.revision !== local.revision) return remote.revision > local.revision;
  return remote.updatedAt > local.updatedAt;
}

/**
 * Server-authoritative Announcement persistence & management service.
 * Prevents republication resets by never persisting cold-boot defaults over the server database
 * and always preferring the highest-revision persisted DB envelope on startup hydration.
 */
export class AnnouncementStoreService {
  private envelope: AnnouncementPersistenceEnvelope = {
    items: cloneDefaults(),
    revision: 0,
    updatedAt: 0,
    initializedByAdmin: false,
  };

  private readonly deps: AnnouncementPersistenceDeps;

  constructor(deps: AnnouncementPersistenceDeps) {
    this.deps = deps;
  }

  /**
   * Loads cached local announcements on startup WITHOUT writing defaults to disk or SQL.
   * On a fresh deploy/republication, holds defaults strictly in memory until DB hydration finishes.
   */
  loadFromDiskOnly(): void {
    if (!fs.existsSync(this.deps.filePath)) {
      this.envelope = {
        items: cloneDefaults(),
        revision: 0,
        updatedAt: 0,
        initializedByAdmin: false,
      };
      return;
    }

    try {
      const parsed = JSON.parse(fs.readFileSync(this.deps.filePath, 'utf8'));
      const env = parseAnnouncementEnvelope(parsed);
      if (env && (env.initializedByAdmin || env.items.length > 0)) {
        this.envelope = env;
      } else {
        this.envelope = {
          items: cloneDefaults(),
          revision: 0,
          updatedAt: 0,
          initializedByAdmin: false,
        };
      }
    } catch {
      this.envelope = {
        items: cloneDefaults(),
        revision: 0,
        updatedAt: 0,
        initializedByAdmin: false,
      };
    }
  }

  /**
   * Hydrates announcements from Supabase Postgres app_state/announcements on server startup.
   * Always supersedes uninitialized cold-boot defaults regardless of local disk state.
   */
  hydrateFromRemote(rawRemoteState: unknown): boolean {
    const remote = parseAnnouncementEnvelope(rawRemoteState);
    if (!remote) return false;
    if (!shouldPreferRemoteEnvelope(this.envelope, remote)) return false;

    this.envelope = {
      items: normalizeAnnouncementOrder(remote.items).slice(0, MAX_STORED_ANNOUNCEMENTS),
      revision: remote.revision,
      updatedAt: remote.updatedAt,
      initializedByAdmin: remote.initializedByAdmin,
    };
    this.writeDiskCacheOnly();
    return true;
  }

  /**
   * Allows restoring from an admin-provided durable backup
   * ONLY when the server is still on uninitialized cold-boot defaults.
   */
  restoreFromDurableBackupIfUninitialized(
    items: readonly GameAnnouncement[],
    nowMs = Date.now()
  ): boolean {
    if (this.envelope.initializedByAdmin) return false;
    const clean = normalizeAnnouncementOrder(
      items.filter((a) => Boolean(a && typeof a.id === 'string' && typeof a.title === 'string'))
    ).slice(0, MAX_STORED_ANNOUNCEMENTS);
    if (clean.length === 0) return false;

    this.envelope = {
      items: clean,
      revision: Math.max(1, this.envelope.revision + 1),
      updatedAt: nowMs,
      initializedByAdmin: true,
    };
    this.persistAll();
    return true;
  }

  private writeDiskCacheOnly(): void {
    try {
      fs.writeFileSync(this.deps.filePath, JSON.stringify(this.envelope, null, 2), 'utf8');
    } catch {
      // ignore read-only disk environments
    }
  }

  private persistAll(deletedId?: string): void {
    this.envelope = {
      ...this.envelope,
      items: normalizeAnnouncementOrder(this.envelope.items).slice(0, MAX_STORED_ANNOUNCEMENTS),
    };
    this.writeDiskCacheOnly();
    if (this.deps.isSqlConfigured()) {
      void this.deps.syncSql('announcements', {
        items: this.envelope.items,
        revision: this.envelope.revision,
        updatedAt: this.envelope.updatedAt,
        initializedByAdmin: this.envelope.initializedByAdmin,
        ...(deletedId ? { deletedId } : {}),
      });
    }
  }

  getMeta(): Pick<AnnouncementPersistenceEnvelope, 'revision' | 'updatedAt' | 'initializedByAdmin'> {
    return {
      revision: this.envelope.revision,
      updatedAt: this.envelope.updatedAt,
      initializedByAdmin: this.envelope.initializedByAdmin,
    };
  }

  getAllAnnouncements(): GameAnnouncement[] {
    return normalizeAnnouncementOrder(this.envelope.items.map((a) => ({ ...a })));
  }

  getPublicAnnouncements(nowMs = Date.now()): GameAnnouncement[] {
    return filterPublicAnnouncements(this.envelope.items, nowMs).map((a) => ({ ...a }));
  }

  getAnnouncementsForRole(role: UserRole | undefined | null, nowMs = Date.now()): GameAnnouncement[] {
    return canManageAnnouncements(role)
      ? this.getAllAnnouncements()
      : this.getPublicAnnouncements(nowMs);
  }

  manage(
    actor: { id: string; name: string; role: UserRole } | null | undefined,
    opts: AnnouncementManageOptions,
    nowMs = Date.now()
  ): AnnouncementManageResult {
    if (!actor || !canManageAnnouncements(actor.role)) {
      return {
        ok: false,
        message: 'Forbidden: Only Admins can add, edit, or delete game announcements.',
      };
    }

    const commitMutation = (
      nextItems: GameAnnouncement[],
      notice: string,
      extra?: {
        broadcastBanner?: AnnouncementBroadcastBanner;
        changedAnnouncement?: GameAnnouncement;
        deletedId?: string;
      }
    ): AnnouncementManageResult => {
      this.envelope = {
        items: normalizeAnnouncementOrder(nextItems).slice(0, MAX_STORED_ANNOUNCEMENTS),
        revision: this.envelope.revision + 1,
        updatedAt: nowMs,
        initializedByAdmin: true,
      };
      this.persistAll(extra?.deletedId);
      return {
        ok: true,
        announcements: this.getAllAnnouncements(),
        publicAnnouncements: this.getPublicAnnouncements(nowMs),
        notice,
        ...extra,
      };
    };

    const makeBroadcastBanner = (ann: GameAnnouncement): AnnouncementBroadcastBanner => ({
      id: ann.id,
      title: ann.title,
      subtitle: ann.subtitle,
      category: ann.category,
      accent: ann.accent,
      authorName: ann.authorName,
      issuedAt: nowMs,
    });

    if (opts.action === 'create') {
      const check = sanitizeAnnouncementInput(opts.announcement ?? {}, actor.name, nowMs);
      if (!check.ok) return check;
      // Place newly created announcement at top of its pinned/unpinned tier
      const existingList = this.envelope.items.map((a) =>
        a.pinned === check.announcement.pinned
          ? { ...a, sortOrder: (a.sortOrder ?? 0) + 1 }
          : a
      );
      const created: GameAnnouncement = { ...check.announcement, sortOrder: 0 };
      const combined = [created, ...existingList];
      const nextList = created.frontPageFeatured
        ? enforceSingleFrontPageFeature(combined, created.id)
        : combined;
      const shouldBroadcast =
        Boolean(opts.broadcastToast ?? opts.announcement?.broadcastToast) &&
        isAnnouncementPubliclyVisible(created, nowMs);
      const label = getAnnouncementStatus(created) === 'draft' ? 'Saved draft' : 'Published announcement';
      return commitMutation(nextList, `${label}: "${created.title}"`, {
        changedAnnouncement: created,
        broadcastBanner: shouldBroadcast ? makeBroadcastBanner(created) : undefined,
      });
    }

    const targetId = String(opts.id ?? opts.announcement?.id ?? '').trim();
    const idx = this.envelope.items.findIndex((a) => a.id === targetId);
    if (idx === -1) {
      return { ok: false, message: 'Announcement not found.' };
    }

    if (opts.action === 'delete') {
      const next = [...this.envelope.items];
      const [removed] = next.splice(idx, 1);
      return commitMutation(next, `Deleted announcement: "${removed.title}"`, {
        deletedId: removed.id,
      });
    }

    if (opts.action === 'toggle_pin') {
      const next = this.envelope.items.map((a, i) =>
        i === idx ? { ...a, pinned: !a.pinned, sortOrder: 0, updatedAt: nowMs } : a
      );
      const updated = next[idx];
      return commitMutation(
        next,
        updated.pinned
          ? `Pinned "${updated.title}" to top of News Feed.`
          : `Unpinned "${updated.title}".`,
        { changedAnnouncement: updated }
      );
    }

    if (opts.action === 'set_status') {
      const nextStatus: AnnouncementStatus = opts.status === 'draft' ? 'draft' : 'published';
      const next: GameAnnouncement[] = this.envelope.items.map((a, i) =>
        i === idx
          ? {
              ...a,
              status: nextStatus,
              frontPageFeatured: nextStatus === 'draft' ? false : a.frontPageFeatured,
              updatedAt: nowMs,
            }
          : a
      );
      const updated = next[idx];
      const shouldBroadcast =
        Boolean(opts.broadcastToast) && isAnnouncementPubliclyVisible(updated, nowMs);
      return commitMutation(
        next,
        nextStatus === 'published'
          ? `Published "${updated.title}" to live News Feed.`
          : `Moved "${updated.title}" to Drafts.`,
        {
          changedAnnouncement: updated,
          broadcastBanner: shouldBroadcast ? makeBroadcastBanner(updated) : undefined,
        }
      );
    }

    if (opts.action === 'set_front_page') {
      const target = this.envelope.items[idx];
      if (getAnnouncementStatus(target) !== 'published' || isAnnouncementExpired(target, nowMs)) {
        return {
          ok: false,
          message: 'Publish an active live announcement before assigning it as the Front-Page Banner.',
        };
      }
      const next = enforceSingleFrontPageFeature(
        this.envelope.items.map((a, i) => (i === idx ? { ...a, updatedAt: nowMs } : a)),
        targetId
      );
      const updated = next[idx];
      return commitMutation(
        next,
        `Assigned "${updated.title}" as Play & Explore Front-Page Banner.`,
        { changedAnnouncement: updated }
      );
    }

    if (opts.action === 'reorder') {
      const dir = opts.direction === 'down' ? 'down' : 'up';
      const res = reorderAnnouncementInList(this.envelope.items, targetId, dir);
      if (!res.moved) {
        return {
          ok: true,
          announcements: this.getAllAnnouncements(),
          publicAnnouncements: this.getPublicAnnouncements(nowMs),
          notice: 'Announcement is already at the edge of its group.',
        };
      }
      const movedItem = res.list.find((a) => a.id === targetId);
      return commitMutation(
        res.list,
        `Moved "${movedItem?.title ?? 'Announcement'}" ${dir === 'up' ? 'up' : 'down'}.`,
        { changedAnnouncement: movedItem }
      );
    }

    if (opts.action === 'update') {
      const existing = this.envelope.items[idx];
      const check = sanitizeAnnouncementInput(opts.announcement ?? {}, actor.name, nowMs, existing);
      if (!check.ok) return check;
      const mapped = this.envelope.items.map((a, i) => (i === idx ? check.announcement : a));
      const next = check.announcement.frontPageFeatured
        ? enforceSingleFrontPageFeature(mapped, check.announcement.id)
        : mapped;
      const shouldBroadcast =
        Boolean(opts.broadcastToast ?? opts.announcement?.broadcastToast) &&
        isAnnouncementPubliclyVisible(check.announcement, nowMs);
      return commitMutation(next, `Updated announcement: "${check.announcement.title}"`, {
        changedAnnouncement: check.announcement,
        broadcastBanner: shouldBroadcast ? makeBroadcastBanner(check.announcement) : undefined,
      });
    }

    return { ok: false, message: 'Unknown announcement action.' };
  }
}

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';
import {
  getAnnouncementStatus,
  normalizeAnnouncementOrder,
  type GameAnnouncement,
} from '../game/announcements.ts';

const ANNOUNCEMENTS_COLLECTION = 'announcements';

function sanitizeAnnouncementId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

function toFirestorePayload(ann: GameAnnouncement, isCreate: boolean) {
  const status = getAnnouncementStatus(ann);
  const base: Record<string, unknown> = {
    id: sanitizeAnnouncementId(ann.id),
    title: String(ann.title ?? '').slice(0, 80),
    category: ann.category,
    status,
    publicVisible: status === 'published',
    pinned: Boolean(ann.pinned),
    frontPageFeatured: Boolean(ann.frontPageFeatured),
    sortOrder: Math.max(0, Math.min(1000, Math.floor(Number(ann.sortOrder ?? 0)))),
    expiresAt: typeof ann.expiresAt === 'number' && Number.isFinite(ann.expiresAt) ? Math.floor(ann.expiresAt) : null,
    bannerPreset: ann.bannerPreset,
    body: String(ann.body ?? '').slice(0, 2400),
    accent: ann.accent,
    authorName: String(ann.authorName ?? 'Admin').slice(0, 32),
    createdAtMs: Math.max(0, Math.floor(Number(ann.createdAt ?? Date.now()))),
    updatedAtMs: Math.max(0, Math.floor(Number(ann.updatedAt ?? Date.now()))),
    updatedAt: serverTimestamp(),
  };

  if (ann.subtitle) base.subtitle = String(ann.subtitle).slice(0, 140);
  if (ann.bannerImageUrl && ann.bannerImageUrl.length <= 450_000) {
    base.bannerImageUrl = ann.bannerImageUrl;
  }
  if (ann.bannerCaption) base.bannerCaption = String(ann.bannerCaption).slice(0, 80);
  if (ann.ctaLabel) base.ctaLabel = String(ann.ctaLabel).slice(0, 36);
  if (ann.ctaWorldName) base.ctaWorldName = String(ann.ctaWorldName).slice(0, 24);
  if (isCreate) {
    base.createdAt = serverTimestamp();
  }
  return base;
}

function fromFirestoreDoc(data: Record<string, unknown>): GameAnnouncement | null {
  if (typeof data.id !== 'string' || typeof data.title !== 'string' || typeof data.body !== 'string') {
    return null;
  }
  return {
    id: data.id,
    title: data.title,
    subtitle: typeof data.subtitle === 'string' && data.subtitle ? data.subtitle : undefined,
    category: data.category as GameAnnouncement['category'],
    status: data.status === 'draft' ? 'draft' : 'published',
    pinned: Boolean(data.pinned),
    frontPageFeatured: Boolean(data.frontPageFeatured),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
    expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : null,
    bannerPreset: data.bannerPreset as GameAnnouncement['bannerPreset'],
    bannerImageUrl:
      typeof data.bannerImageUrl === 'string' && data.bannerImageUrl
        ? data.bannerImageUrl
        : undefined,
    bannerCaption:
      typeof data.bannerCaption === 'string' && data.bannerCaption ? data.bannerCaption : undefined,
    body: data.body,
    ctaLabel: typeof data.ctaLabel === 'string' && data.ctaLabel ? data.ctaLabel : undefined,
    ctaWorldName:
      typeof data.ctaWorldName === 'string' && data.ctaWorldName ? data.ctaWorldName : undefined,
    accent: data.accent as GameAnnouncement['accent'],
    authorName: typeof data.authorName === 'string' ? data.authorName : 'Admin',
    createdAt: typeof data.createdAtMs === 'number' ? data.createdAtMs : Date.now(),
    updatedAt: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : Date.now(),
  };
}

/**
 * Mirrors an admin-authored announcement change to Firestore (`alterbitrealmsserver-db`)
 * so announcements remain durably backed up across project republications even if Cloud SQL is offline.
 */
export async function mirrorAnnouncementSnapshotToFirestore(
  announcements: readonly GameAnnouncement[],
  deletedId?: string
): Promise<void> {
  if (!auth.currentUser) return;

  if (deletedId) {
    const safeDelId = sanitizeAnnouncementId(deletedId);
    const delRef = doc(db, ANNOUNCEMENTS_COLLECTION, safeDelId);
    try {
      await deleteDoc(delRef);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `${ANNOUNCEMENTS_COLLECTION}/${safeDelId}`);
      } catch {
        // non-fatal backup sync error
      }
    }
  }

  for (const ann of announcements) {
    const safeId = sanitizeAnnouncementId(ann.id);
    const ref = doc(db, ANNOUNCEMENTS_COLLECTION, safeId);
    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, toFirestorePayload(ann, false));
      } else {
        await setDoc(ref, toFirestorePayload(ann, true));
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `${ANNOUNCEMENTS_COLLECTION}/${safeId}`);
      } catch {
        // non-fatal backup sync error
      }
    }
  }
}

/**
 * Reads durably saved announcements from Firestore (`alterbitrealmsserver-db`).
 * Admins read all documents (including drafts); players only query `publicVisible == true`.
 */
export async function loadAnnouncementsFromFirestoreBackup(
  isAdmin: boolean
): Promise<GameAnnouncement[]> {
  try {
    const colRef = collection(db, ANNOUNCEMENTS_COLLECTION);
    const q = isAdmin ? colRef : query(colRef, where('publicVisible', '==', true));
    const snap = await getDocs(q);
    const loaded: GameAnnouncement[] = [];
    snap.forEach((docSnap) => {
      const parsed = fromFirestoreDoc(docSnap.data() as Record<string, unknown>);
      if (parsed) loaded.push(parsed);
    });
    return normalizeAnnouncementOrder(loaded);
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, ANNOUNCEMENTS_COLLECTION);
    } catch {
      // non-fatal fallback error
    }
    return [];
  }
}

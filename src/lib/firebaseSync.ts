import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';
import type { AuthUserProfile } from '../game/network.ts';
import type { WorldState } from '../game/worldGen.ts';
import {
  roundFishingScoreFp,
  sortFishingLeaderboardEntries,
  type FishingLeaderboardRecord,
} from '../game/fishing.ts';

export interface LivePresenceEntry {
  uid: string;
  playerName: string;
  worldName: string;
  x: number;
  y: number;
  level: number;
  online: boolean;
}

export function encodeTilesRle(tiles: number[]): string {
  if (!tiles.length) return '';
  const parts: string[] = [];
  let cur = tiles[0];
  let count = 1;
  for (let i = 1; i < tiles.length; i++) {
    if (tiles[i] === cur) {
      count += 1;
    } else {
      parts.push(count > 1 ? `${cur}x${count}` : `${cur}`);
      cur = tiles[i];
      count = 1;
    }
  }
  parts.push(count > 1 ? `${cur}x${count}` : `${cur}`);
  return parts.join(',');
}

const knownExistingDocs = new Set<string>();

let pendingUserSync: { profile: AuthUserProfile; currentWorld: string } | null = null;
let userSyncTimer: ReturnType<typeof setTimeout> | null = null;

const pendingWorldSyncs = new Map<string, WorldState>();
const worldSyncTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function scheduleUserSyncToFirestore(
  profile: AuthUserProfile,
  currentWorld: string,
  delayMs = 2000
): void {
  if (profile.isTestingAccount) return;
  pendingUserSync = { profile, currentWorld };
  if (userSyncTimer) clearTimeout(userSyncTimer);
  userSyncTimer = setTimeout(() => {
    userSyncTimer = null;
    const job = pendingUserSync;
    pendingUserSync = null;
    if (job && !job.profile.isTestingAccount) {
      void syncUserToFirestore(job.profile, job.currentWorld).catch(() => {});
    }
  }, delayMs);
}

export function scheduleWorldSyncToFirestore(world: WorldState, delayMs = 3000): void {
  if (world.isTemporary || world.worldKind === 'rift' || world.worldKind === 'mine_shaft') return;
  const worldId = world.name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
  if (!worldId) return;
  pendingWorldSyncs.set(worldId, world);
  const existingTimer = worldSyncTimers.get(worldId);
  if (existingTimer) clearTimeout(existingTimer);
  worldSyncTimers.set(
    worldId,
    setTimeout(() => {
      worldSyncTimers.delete(worldId);
      const latest = pendingWorldSyncs.get(worldId);
      pendingWorldSyncs.delete(worldId);
      if (latest && !latest.isTemporary) {
        void syncWorldToFirestore(latest).catch(() => {});
      }
    }, delayMs)
  );
}

export function cancelPendingFirestoreSync(): void {
  if (userSyncTimer) {
    clearTimeout(userSyncTimer);
    userSyncTimer = null;
  }
  pendingUserSync = null;
  for (const [worldId, timer] of worldSyncTimers.entries()) {
    clearTimeout(timer);
    worldSyncTimers.delete(worldId);
  }
  pendingWorldSyncs.clear();
}

export async function cleanupTestingAccountFirestoreDocs(): Promise<void> {
  cancelPendingFirestoreSync();
  const user = auth.currentUser;
  if (!user) return;
  const uid = user.uid;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return;
  const paths = [
    doc(db, 'fishing_leaderboard', uid),
    doc(db, 'users', uid, 'public', 'profile'),
    doc(db, 'users', uid, 'private', 'account'),
  ];
  await Promise.allSettled(paths.map((ref) => deleteDoc(ref)));
  knownExistingDocs.delete(`fishing_leaderboard/${uid}`);
  knownExistingDocs.delete(`users/${uid}/public/profile`);
  knownExistingDocs.delete(`users/${uid}/private/account`);
}

export async function flushPendingFirestoreSync(): Promise<void> {
  const tasks: Promise<void>[] = [];
  if (userSyncTimer) {
    clearTimeout(userSyncTimer);
    userSyncTimer = null;
  }
  if (pendingUserSync) {
    const job = pendingUserSync;
    pendingUserSync = null;
    if (!job.profile.isTestingAccount) {
      tasks.push(syncUserToFirestore(job.profile, job.currentWorld).catch(() => {}));
    }
  }
  for (const [worldId, timer] of worldSyncTimers.entries()) {
    clearTimeout(timer);
    worldSyncTimers.delete(worldId);
    const latest = pendingWorldSyncs.get(worldId);
    pendingWorldSyncs.delete(worldId);
    if (latest && !latest.isTemporary) {
      tasks.push(syncWorldToFirestore(latest).catch(() => {}));
    }
  }
  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}

export async function syncUserToFirestore(
  profile: AuthUserProfile,
  currentWorld: string
): Promise<void> {
  if (profile.isTestingAccount) return;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const uid = user.uid;
  const publicPath = `users/${uid}/public/profile`;
  const privatePath = `users/${uid}/private/account`;

  try {
    const publicRef = doc(db, 'users', uid, 'public', 'profile');
    const publicData = {
      uid,
      playerName: profile.playerName.slice(0, 32) || 'Explorer',
      level: Math.max(1, Math.min(999, Math.floor(profile.level || 1))),
      role: profile.role === 'admin' ? 'admin' : 'player',
      currentWorld: (currentWorld || '').slice(0, 32),
      updatedAt: serverTimestamp(),
    };
    const publicExists =
      knownExistingDocs.has(publicPath) || (await getDoc(publicRef)).exists();
    if (!publicExists) {
      await setDoc(publicRef, publicData);
    } else {
      await updateDoc(publicRef, {
        playerName: publicData.playerName,
        level: publicData.level,
        role: publicData.role,
        currentWorld: publicData.currentWorld,
        updatedAt: serverTimestamp(),
      });
    }
    knownExistingDocs.add(publicPath);
  } catch (error) {
    knownExistingDocs.delete(publicPath);
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  try {
    const privateRef = doc(db, 'users', uid, 'private', 'account');
    const payload = {
      uid,
      email: (profile.email || user.email || '').slice(0, 160),
      gems: Math.max(0, Math.min(100000000, Math.floor(profile.gems || 0))),
      xp: Math.max(0, Math.floor(profile.xp || 0)),
      level: Math.max(1, Math.min(999, Math.floor(profile.level || 1))),
      favoriteWorlds: (profile.favoriteWorlds || []).slice(0, 30),
      recentWorlds: (profile.recentWorlds || []).slice(0, 30),
      inventory: (profile.inventory || []).slice(0, 200),
      equipped: profile.equipped || {},
      stats: profile.stats || {},
      unclaimedWl: Math.max(0, Math.min(1000000, Math.floor(profile.unclaimedWl || 0))),
      activeBuffs: (profile.activeBuffs || []).slice(0, 10),
      updatedAt: serverTimestamp(),
    };
    const privateExists =
      knownExistingDocs.has(privatePath) || (await getDoc(privateRef)).exists();
    if (!privateExists) {
      await setDoc(privateRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privateRef, payload);
    }
    knownExistingDocs.add(privatePath);
  } catch (error) {
    knownExistingDocs.delete(privatePath);
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  const fishCaught = Math.max(0, Math.min(10000000, Math.floor(Number(profile.stats?.fishCaught ?? 0))));
  const fishingScore = roundFishingScoreFp(Math.min(100000000, Math.max(0, Number(profile.fishingScore ?? 0))));
  if (fishCaught > 0 || fishingScore > 0) {
    await syncFishingLeaderboardEntry({
      playerName: profile.playerName,
      fishingScore,
      fishCaught,
    }).catch(() => {});
  }
}

export async function syncFishingLeaderboardEntry(opts: {
  playerName: string;
  fishingScore: number;
  fishCaught: number;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const uid = user.uid;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return;
  const leaderboardPath = `fishing_leaderboard/${uid}`;

  const cleanName = (opts.playerName || 'Explorer').trim().slice(0, 32) || 'Explorer';
  const cleanScore = roundFishingScoreFp(Math.min(100000000, Math.max(0, Number(opts.fishingScore) || 0)));
  const cleanCaught = Math.max(0, Math.min(10000000, Math.floor(Number(opts.fishCaught) || 0)));

  try {
    const entryRef = doc(db, 'fishing_leaderboard', uid);
    const exists = knownExistingDocs.has(leaderboardPath) || (await getDoc(entryRef)).exists();
    if (!exists) {
      await setDoc(entryRef, {
        uid,
        playerName: cleanName,
        fishingScore: cleanScore,
        fishCaught: cleanCaught,
        publicVisible: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(entryRef, {
        playerName: cleanName,
        fishingScore: cleanScore,
        fishCaught: cleanCaught,
        publicVisible: true,
        updatedAt: serverTimestamp(),
      });
    }
    knownExistingDocs.add(leaderboardPath);
  } catch (error) {
    knownExistingDocs.delete(leaderboardPath);
    handleFirestoreError(error, OperationType.WRITE, leaderboardPath);
  }
}

export async function fetchFishingLeaderboardFromFirestore(
  maxEntries = 100
): Promise<FishingLeaderboardRecord[]> {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(Number(maxEntries) || 100)));
  const path = 'fishing_leaderboard';
  try {
    const q = query(
      collection(db, 'fishing_leaderboard'),
      where('publicVisible', '==', true),
      orderBy('fishingScore', 'desc'),
      limit(safeLimit)
    );
    const snapshot = await getDocs(q);
    const entries: FishingLeaderboardRecord[] = [];
    const syntheticUidRe =
      /^(farmer_crop_|lock_owner_|world_xp_owner_|world_xp_visitor_|ct_admin_|ct_owner_|ct_visitor_|admin_mw|visitor_mw|test_|qa_)/i;
    const syntheticNameRe =
      /^(Farmer_|Pilot_|QA\d+|Verif$|CropFarmer$|LockOwner$|RealmOwner$|Visitor$|TokenAdmin$|TokenOwner$|TokenVisitor$|PrivateOwner$|WorldMaster$|TestUser|TestPlayer)/;
    snapshot.forEach((docSnap) => {
      const raw = docSnap.data();
      const uid = String(raw.uid ?? docSnap.id);
      const playerName = String(raw.playerName ?? 'Explorer').slice(0, 32);
      if (syntheticUidRe.test(uid) || syntheticNameRe.test(playerName)) return;
      const fishCaught = Math.max(0, Math.floor(Number(raw.fishCaught ?? 0)));
      const fishingScore = roundFishingScoreFp(Number(raw.fishingScore ?? 0));
      if (fishCaught <= 0 && fishingScore <= 0) return;
      const updatedAtRaw = raw.updatedAt as { toMillis?: () => number } | undefined;
      entries.push({
        uid,
        playerName,
        fishingScore,
        fishCaught,
        updatedAt: typeof updatedAtRaw?.toMillis === 'function' ? updatedAtRaw.toMillis() : undefined,
      });
    });
    return sortFishingLeaderboardEntries(entries);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncWorldToFirestore(_world: WorldState): Promise<void> {
  // Worlds are server-authoritative in Firestore (firestore.rules denies direct client writes).
  return;
}

export async function publishWorldPresence(opts: {
  worldName: string;
  playerName: string;
  x: number;
  y: number;
  level: number;
  online: boolean;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const worldId = opts.worldName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  if (!worldId) return;
  const presencePath = `worlds/${worldId}/presence/${user.uid}`;

  try {
    const presenceRef = doc(db, 'worlds', worldId, 'presence', user.uid);
    const data = {
      uid: user.uid,
      playerName: (opts.playerName || 'Explorer').slice(0, 32),
      worldName: worldId,
      x: Math.max(0, Math.min(4800, Math.round(opts.x))),
      y: Math.max(0, Math.min(7200, Math.round(opts.y))),
      level: Math.max(1, Math.min(999, Math.floor(opts.level || 1))),
      online: Boolean(opts.online),
      updatedAt: serverTimestamp(),
    };
    const exists = knownExistingDocs.has(presencePath) || (await getDoc(presenceRef)).exists();
    if (!exists) {
      await setDoc(presenceRef, data);
    } else {
      await updateDoc(presenceRef, {
        playerName: data.playerName,
        x: data.x,
        y: data.y,
        level: data.level,
        online: data.online,
        updatedAt: serverTimestamp(),
      });
    }
    knownExistingDocs.add(presencePath);
  } catch (error) {
    knownExistingDocs.delete(presencePath);
    const code = (error as { code?: string })?.code;
    if (code === 'permission-denied') return;
    handleFirestoreError(error, OperationType.WRITE, presencePath);
  }
}

export function subscribeWorldPresence(
  worldName: string,
  onPresence: (players: LivePresenceEntry[]) => void
): Unsubscribe {
  const worldId = worldName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  if (!auth.currentUser || !auth.currentUser.emailVerified || !worldId) {
    return () => {};
  }
  const path = `worlds/${worldId}/presence`;
  const q = query(
    collection(db, 'worlds', worldId, 'presence'),
    where('online', '==', true),
    where('worldName', '==', worldId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const entries: LivePresenceEntry[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          uid: String(raw.uid ?? d.id),
          playerName: String(raw.playerName ?? 'Explorer'),
          worldName: String(raw.worldName ?? worldId),
          x: Number(raw.x ?? 0),
          y: Number(raw.y ?? 0),
          level: Number(raw.level ?? 1),
          online: Boolean(raw.online),
        };
      });
      onPresence(entries);
    },
    (error) => {
      const code = (error as { code?: string })?.code;
      if (code === 'permission-denied' || code === 'unavailable') return;
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Avoid uncaught exception inside Firestore SDK snapshot listener
      }
    }
  );
}

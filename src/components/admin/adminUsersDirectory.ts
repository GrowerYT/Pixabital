import type { AdminPlayerProfile, InventorySlot, UserRole } from '../../game/network.ts';
import { isWardrobeItem } from '../../game/rules.ts';

export type AdminUsersSortOrder =
  | 'newest_first'
  | 'oldest_first'
  | 'highest_level'
  | 'most_gems';

export type AdminUsersRoleFilter = 'all' | UserRole;

export type AdminUsersSearchMode = 'username_only' | 'all_fields';

export interface AdminUsersFilterOptions {
  query?: string;
  searchMode?: AdminUsersSearchMode;
  roleFilter?: AdminUsersRoleFilter;
  onlineOnly?: boolean;
  sortOrder?: AdminUsersSortOrder;
}

export function getEffectiveCreatedAt(profile: Pick<AdminPlayerProfile, 'createdAt' | 'lastSeenAt'>): number {
  if (typeof profile.createdAt === 'number' && Number.isFinite(profile.createdAt) && profile.createdAt > 0) {
    return profile.createdAt;
  }
  if (typeof profile.lastSeenAt === 'number' && Number.isFinite(profile.lastSeenAt) && profile.lastSeenAt > 0) {
    return profile.lastSeenAt;
  }
  return 0;
}

export function sortAdminUserProfiles(
  profiles: readonly AdminPlayerProfile[],
  sortOrder: AdminUsersSortOrder = 'newest_first'
): AdminPlayerProfile[] {
  const copy = [...profiles];
  copy.sort((a, b) => {
    if (sortOrder === 'newest_first') {
      const aTime = getEffectiveCreatedAt(a);
      const bTime = getEffectiveCreatedAt(b);
      if (bTime !== aTime) return bTime - aTime;
      return a.name.localeCompare(b.name);
    }
    if (sortOrder === 'oldest_first') {
      const aTime = getEffectiveCreatedAt(a);
      const bTime = getEffectiveCreatedAt(b);
      if (aTime !== bTime) return aTime - bTime;
      return a.name.localeCompare(b.name);
    }
    if (sortOrder === 'highest_level') {
      if (b.level !== a.level) return b.level - a.level;
      if (b.xp !== a.xp) return b.xp - a.xp;
      return getEffectiveCreatedAt(b) - getEffectiveCreatedAt(a);
    }
    if (sortOrder === 'most_gems') {
      if (b.gems !== a.gems) return b.gems - a.gems;
      return getEffectiveCreatedAt(b) - getEffectiveCreatedAt(a);
    }
    return 0;
  });
  return copy;
}

export function filterAdminUserProfiles(
  profiles: readonly AdminPlayerProfile[],
  options: AdminUsersFilterOptions = {}
): AdminPlayerProfile[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const searchMode: AdminUsersSearchMode = options.searchMode ?? 'username_only';
  const roleFilter: AdminUsersRoleFilter = options.roleFilter ?? 'all';
  const onlineOnly = Boolean(options.onlineOnly);
  const sortOrder: AdminUsersSortOrder = options.sortOrder ?? 'newest_first';

  const matched = profiles.filter((p) => {
    if (onlineOnly && !p.isOnline) return false;
    if (roleFilter !== 'all' && p.role !== roleFilter) return false;
    if (!q) return true;

    const nameMatch = p.name.toLowerCase().includes(q);
    if (searchMode === 'username_only') {
      return nameMatch;
    }

    return (
      nameMatch ||
      p.id.toLowerCase().includes(q) ||
      (p.email ?? '').toLowerCase().includes(q) ||
      (p.ownedWorldName ?? '').toLowerCase().includes(q) ||
      (p.currentWorldName ?? '').toLowerCase().includes(q)
    );
  });

  return sortAdminUserProfiles(matched, sortOrder);
}

export interface PartitionedUserInventorySlot {
  slotIndex: number;
  slot: InventorySlot;
  compartment: 'backpack' | 'wardrobe';
}

export function partitionUserInventorySlots(
  inventory: readonly InventorySlot[] | undefined
): {
  backpackSlots: PartitionedUserInventorySlot[];
  wardrobeSlots: PartitionedUserInventorySlot[];
} {
  const backpackSlots: PartitionedUserInventorySlot[] = [];
  const wardrobeSlots: PartitionedUserInventorySlot[] = [];
  if (!Array.isArray(inventory)) {
    return { backpackSlots, wardrobeSlots };
  }
  inventory.forEach((slot, slotIndex) => {
    if (!slot || slot.qty <= 0) return;
    const compartment: 'backpack' | 'wardrobe' = isWardrobeItem(slot.itemId)
      ? 'wardrobe'
      : 'backpack';
    const entry: PartitionedUserInventorySlot = { slotIndex, slot, compartment };
    if (compartment === 'wardrobe') {
      wardrobeSlots.push(entry);
    } else {
      backpackSlots.push(entry);
    }
  });
  return { backpackSlots, wardrobeSlots };
}

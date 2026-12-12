import type {
  AreaLockRecord,
  AtmMachineRecord,
  DisplayBlockRecord,
  DoorLinkRecord,
  FishArchiveRecord,
  GuestbookRecord,
  MannequinRecord,
  MannequinSlotKey,
  ShareLockRecord,
  BfgCollectorRecord,
  FurnaceRecord,
  OreCrusherRecord,
  MatteragenRecord,
  PlantedTree,
  SeedPotRecord,
  VaultboxRecord,
  VendingMachineRecord,
  WorldLockRecord,
  WorldState,
} from './worldGen.ts';
import type { EquippedWearables } from './pixelArt.ts';
import type { BuffType, PlayerStatKey, WorldSceneryTheme } from './catalog.ts';
import type { GameConfig } from './config.ts';
import type { FluidDelta, LiquidPoolInfo } from './fluids.ts';
import type {
  FishSizeTier,
  FishingBitePayload,
  FishingModifiers,
  RodHandlingQualityLevel,
  RodInstanceStats,
} from './fishing.ts';
import { isOfflineLocalMode, resolveApiUrl, resolveWsUrl } from '../lib/connectionMode.ts';
import { localVirtualServer } from './offline/localVirtualServer.ts';
import type { HostedAdminPermissions, ServerIdentityInfo } from './version.ts';

export type { HostedAdminPermissions, ServerIdentityInfo };
export type UserRole = 'player' | 'admin';

export interface InventorySlot {
  itemId: number;
  qty: number;
  durability?: number;
  maxDurability?: number;
  /** Stable identity for an individual fishing rod instance. */
  rodInstanceId?: string;
  /** Persisted individual rod upgrade level (1–3). */
  rodUpgradeLevel?: 1 | 2 | 3;
  /** Persisted individual rod Handling Quality level (1–5, fresh rods start at 1). */
  rodHandlingQuality?: RodHandlingQualityLevel;
  /** Optional per-rod attribute overrides (Reel Strength, Damage Power, Line Tension Capacity). */
  rodStats?: RodInstanceStats;
  /** Stable identity for an individual caught fish instance (always unstackable: qty = 1). */
  fishInstanceId?: string;
  /** Exact individual fish weight in grams (e.g. 420 -> "420 g", 14650 -> "14.65 kg"). */
  fishWeightGrams?: number;
  /** Rolled size tier for this specific fish catch. */
  fishSizeTier?: FishSizeTier;
  /** Effective fishing depth (1..6) where this fish was landed. */
  caughtDepth?: number;
  /** Individual appraised catch gem value for this specific fish weight & species. */
  fishGemValue?: number;
}

export interface ActiveBuff {
  buffType: BuffType;
  label: string;
  bonusPct: number;
  expiresAt: number;
}

export type FishFightPattern = 'darting' | 'surging' | 'deep_run' | 'erratic';



export interface FishingCastState {
  playerId: string;
  playerName: string;
  bobberTx: number;
  bobberTy: number;
  fluidType: 1 | 2;
  depthTier: LiquidPoolInfo['depthTier'];
  depthLevel: number;
  waterColumnDepth: number;
  rodItemId: number;
  baitItemId: number;
  biting: boolean;
  startedAt: number;
  pullProgress?: number;
  lineTension?: number;
  bobberOffset?: number;
  fightPattern?: FishFightPattern;
  zoneId?: string;
}

export interface ExchangeListing {
  id: string;
  sellerId: string;
  sellerName: string;
  itemId: number;
  bundleSize: number;
  bundlesAvailable: number;
  priceWl: number;
  createdAt: number;
}

export interface ExchangePriceStat {
  itemId: number;
  avgUnitWl: number;
  lastTradeWl: number;
  volumeSold: number;
  updatedAt: number;
}

export interface ExchangeSnapshot {
  listings: ExchangeListing[];
  priceStats: Record<number, ExchangePriceStat>;
  totalWlBurned: number;
  totalGemsCleared: number;
}

export interface WorldDrop {
  id: string;
  itemId: number;
  qty: number;
  x: number;
  y: number;
  isGem?: boolean;
  droppedByPlayerId?: string;
  pickupUnlockAt?: number;
  durability?: number;
  maxDurability?: number;
  rodInstanceId?: string;
  rodUpgradeLevel?: 1 | 2 | 3;
  rodHandlingQuality?: RodHandlingQualityLevel;
  rodStats?: RodInstanceStats;
  fishInstanceId?: string;
  fishWeightGrams?: number;
  fishSizeTier?: FishSizeTier;
  caughtDepth?: number;
  fishGemValue?: number;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  punching: boolean;
  placing?: boolean;
  shirtColor: string;
  level: number;
  equipped?: EquippedWearables;
  role?: UserRole;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface WorldSummary {
  name: string;
  playerCount: number;
  ownerName: string | null;
  publicAccess: boolean;
  ownerId?: string | null;
  guestIds?: string[];
  accessKind?: 'nexus' | 'home' | 'public' | 'guest';
  worldKind?: 'standard' | 'mine_shaft' | 'rift';
  lastSeen?: number;
  width?: number;
  height?: number;
  isPersonalRealm?: boolean;
  worldLevel?: number;
  worldXp?: number;
}

export interface AdminPlayerProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  level: number;
  xp: number;
  gems: number;
  alterbits: number;
  pixobytes?: number;
  cropMasteryLevel: number;
  cropMasteryXp: number;
  farmablockMasteryLevel: number;
  farmablockMasteryXp: number;
  unclaimedWl: number;
  ownedWorldName: string | null;
  inventoryCount: number;
  inventorySlots: number;
  inventory?: InventorySlot[];
  equipped?: EquippedWearables;
  shirtColor?: string;
  stats: Record<string, number>;
  claimedAchievementsCount: number;
  totalAchievementsCount: number;
  favoriteWorlds: string[];
  recentWorlds: string[];
  createdAt: number | null;
  isOnline: boolean;
  currentWorldName: string | null;
  onlineCoords?: { tx: number; ty: number } | null;
  lastSeenAt: number | null;
}

export interface WorldEntityDescriptor {
  entityId: string;
  kind: 'player' | 'npc';
  name: string;
  tx: number;
  ty: number;
  itemId?: number;
  role?: UserRole;
  level?: number;
}

export interface FriendEntry {
  id: string;
  name: string;
  online: boolean;
  worldName: string | null;
}

export interface FriendRequestEntry {
  fromId: string;
  fromName: string;
  timestamp: number;
}

export interface AuthUserProfile {
  playerId: string;
  playerName: string;
  email: string;
  role: UserRole;
  gems: number;
  alterbits: number;
  pixobytes?: number;
  xp: number;
  level: number;
  cropMasteryXp: number;
  cropMasteryLevel: number;
  farmablockMasteryXp: number;
  farmablockMasteryLevel: number;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  stats: Record<PlayerStatKey, number>;
  claimedAchievements: string[];
  friends: FriendEntry[];
  incomingRequests: FriendRequestEntry[];
  favoriteWorlds: string[];
  recentWorlds: string[];
  activeBuffs: ActiveBuff[];
  unclaimedWl: number;
  hasClaimedStarterLootbox?: boolean;
  maxInventorySlots?: number;
  ownedWorldName?: string | null;
  riftCompletions?: Record<number, number>;
  riftPermits?: Record<number, boolean>;
  fishingScore?: number;
  isTestingAccount?: boolean;
  serverInfo?: ServerIdentityInfo;
}

export interface PublicPlayerProfile {
  playerId: string;
  playerName: string;
  role: UserRole;
  level: number;
  cropMasteryLevel: number;
  cropMasteryXp: number;
  farmablockMasteryLevel: number;
  farmablockMasteryXp: number;
  ownedWorldName: string | null;
  claimedAchievementsCount: number;
  totalAchievementsCount: number;
  equipped: EquippedWearables;
}

export interface ResumePosition {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
}

export interface ClientMessageMeta {
  ackId?: string;
  clientRevision?: number;
  sessionToken?: string;
}

export interface TileActionPayloadMap {
  lock: {
    publicAccess?: boolean;
    addEditorName?: string;
    removeEditorId?: string;
    permissionTargetId?: string;
    permissions?: Partial<import('./shareLocks.ts').ShareLockPermissions>;
  };
  vending: {
    action: 'stock' | 'withdraw';
    stockItemId?: number;
    stockQty?: number;
    priceItemId?: number;
    priceQty?: number;
  };
  buy_vending: {
    units: number;
    txId: string;
  };
  sign: {
    text: string;
  };
  furnace: {
    action: 'craft' | 'collect' | 'repair';
    recipeId?: string;
    toolItemId?: number;
  };
  ore_crusher: {
    action: 'crush' | 'collect';
    recipeId?: string;
    batchQty?: 1 | 5 | 10 | number;
  };
  bfg: {
    action: 'toggle' | 'withdraw';
  };
  toggle_generator: {
    generatorKind: 'atm' | 'matteragen';
    active: boolean;
  };
  upgrade_matteragen: Record<string, never>;
  claim_matteragen: Record<string, never>;
  shifter_orb: {
    orbItemId: number;
  };
  configure_door: {
    targetX: number;
    targetY: number;
    label?: string;
  };
  use_door: Record<string, never>;
  vaultbox: {
    action: 'deposit' | 'withdraw';
    itemId?: number;
    qty?: number;
    slotIndex?: number;
    invIndex?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  };
  display_block: {
    action: 'store' | 'withdraw';
    itemId?: number;
    invIndex?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  };
  guestbook: {
    action: 'post' | 'edit_title' | 'delete_entry' | 'wipe';
    message?: string;
    text?: string;
    title?: string;
    entryId?: string;
  };
  fish_archive: {
    action: 'deposit' | 'deposit_all' | 'withdraw';
    itemId?: number;
    fishInstanceId?: string;
    invIndex?: number;
  };
  mannequin: {
    slotKey: MannequinSlotKey;
    action: 'equip' | 'unequip';
    invIndex?: number;
  };
  unlock_worldcore_furnace: Record<string, never>;
  unlock_worldcore_vaultbox: Record<string, never>;
  place_worldcore_fish_archive: Record<string, never>;
  world_core_access: {
    publicAccess?: boolean;
    addGuestName?: string;
    removeGuestId?: string;
  };
  homeworld_upgrade: {
    track: 'world_size' | 'fertility' | 'power_capacity';
  };
  reservoir_upgrade: {
    subtrack: 'capacity' | 'replenish';
  };
  matteragen_upgrade_track: {
    track: 'cycle' | 'energetic' | 'yield';
  };
  matteragen_relocate: {
    targetTx: number;
    targetTy: number;
  };
}

export type TileActionKind = keyof TileActionPayloadMap;

export type TileActionMessage<K extends TileActionKind = TileActionKind> = {
  [P in K]: {
    type: 'tile_action';
    kind: P;
    tx: number;
    ty: number;
    payload: TileActionPayloadMap[P];
  };
}[K];

export type ClientMessagePayload =
  | { type: 'hello'; token: string }
  | { type: 'ping'; clientTime: number; clientRevision?: number }
  | { type: 'join_world'; worldName: string; resumePosition?: ResumePosition }
  | { type: 'create_world'; worldName: string; terraBlast?: boolean }
  | { type: 'leave_world'; cleanupTemporary?: boolean }
  | { type: 'use_entrance_portal' }
  | TileActionMessage

  | {
      type: 'move';
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      grounded: boolean;
      punching: boolean;
      placing?: boolean;
    }
  | { type: 'punch_tile'; tx: number; ty: number; toolItemId?: number; adminEdit?: boolean }
  | { type: 'place_tile'; tx: number; ty: number; itemId: number; adminEdit?: boolean }
  | { type: 'pickup_drop'; dropId: string; x?: number; y?: number }
  | { type: 'splice_seeds'; seedA: number; seedB: number }
  | { type: 'buy_gem_store'; listingId: string; txId: string }
  | {
      type: 'configure_lock';
      tx: number;
      ty: number;
      publicAccess?: boolean;
      addEditorName?: string;
      removeEditorId?: string;
      permissionTargetId?: string;
      permissions?: Partial<import('./shareLocks.ts').ShareLockPermissions>;
    }
  | {
      type: 'configure_vending';
      tx: number;
      ty: number;
      action: 'stock' | 'withdraw';
      stockItemId?: number;
      stockQty?: number;
      priceItemId?: number;
      priceQty?: number;
    }
  | {
      type: 'buy_vending';
      tx: number;
      ty: number;
      units: number;
      txId: string;
    }
  | { type: 'configure_sign'; tx: number; ty: number; text: string }
  | { type: 'equip_wearable'; itemId: number }
  | {
      type: 'friend_action';
      action: 'send_request' | 'accept' | 'decline' | 'remove';
      targetNameOrId: string;
    }
  | { type: 'claim_achievement'; achievementId: string }
  | { type: 'toggle_favorite_world'; worldName: string }
  | { type: 'chat'; text: string }
  | { type: 'chat_typing'; isTyping: boolean }
  | { type: 'list_worlds' }
  | { type: 'update_game_config'; config: GameConfig }
  | {
      type: 'admin_action';
      action:
        | 'grant_item'
        | 'grant_items_batch'
        | 'modify_player_values'
        | 'set_player_role'
        | 'set_rod_quality'
        | 'grant_gems'
        | 'clear_inventory'
        | 'delete_inventory_slot'
        | 'grow_all_trees'
        | 'reset_config'
        | 'rebuild_nexus'
        | 'sys_paint_tile'
        | 'sys_clear_tile'
        | 'sys_fill_rect'
        | 'sys_set_spawn'
        | 'sys_reset_world';
      itemId?: number;
      qty?: number;
      items?: Array<{ itemId: number; qty: number }>;
      equipAfterGrant?: boolean;
      targetPlayerId?: string;
      targetRole?: UserRole;
      gems?: number;
      valueMode?: 'add' | 'set';
      alterbits?: number;
      pixobytes?: number;
      xp?: number;
      level?: number;
      cropMasteryLevel?: number;
      cropMasteryXp?: number;
      farmablockMasteryLevel?: number;
      farmablockMasteryXp?: number;
      slotIndex?: number;
      rodInstanceId?: string;
      rodHandlingQuality?: RodHandlingQualityLevel;
      fishInstanceId?: string;
      tx?: number;
      ty?: number;
      tx2?: number;
      ty2?: number;
      layer?: 'fg' | 'bg' | 'both';
      inventoryLayer?: 'backpack' | 'wardrobe' | 'all';
    }
  | { type: 'use_consumable'; itemId: number }
  | { type: 'exit_mine_shaft' }
  | {
      type: 'configure_furnace';
      tx: number;
      ty: number;
      action: 'craft' | 'collect' | 'repair';
      recipeId?: string;
      toolItemId?: number;
    }
  | {
      type: 'configure_ore_crusher';
      tx: number;
      ty: number;
      action: 'crush' | 'collect';
      recipeId?: string;
      batchQty?: number;
    }
  | {
      type: 'configure_bfg';
      tx: number;
      ty: number;
      action: 'toggle' | 'withdraw';
    }
  | { type: 'cast_fishing'; tx: number; ty: number; rodItemId: number; baitItemId: number }
  | { type: 'fishing_hook' }
  | {
      type: 'fishing_complete';
      outcome: 'landed' | 'escaped' | 'line_snap' | 'lure_stolen' | 'missed_strike' | 'cancelled';
    }
  | { type: 'upgrade_fishing_rod'; rodInstanceId: string }
  | { type: 'upgrade_matteragen'; tx: number; ty: number }
  | { type: 'upgrade_matteragen_track'; tx: number; ty: number; track: 'cycle' | 'energetic' | 'yield' }
  | { type: 'relocate_matteragen'; tx: number; ty: number; targetTx: number; targetTy: number }
  | { type: 'claim_matteragen'; tx: number; ty: number }
  | { type: 'toggle_generator_active'; kind: 'atm' | 'matteragen'; tx: number; ty: number; active: boolean }
  | { type: 'homeworld_upgrade'; track: 'world_size' | 'fertility' | 'power_capacity' }
  | { type: 'reservoir_upgrade'; subtrack: 'capacity' | 'replenish' }
  | { type: 'rift_action'; action: 'buy_permit' | 'buy_key' | 'enter_rift'; tier: 1 | 2 | 3 | 4 | 5 }
  | { type: 'unlock_worldcore_furnace' }
  | { type: 'unlock_worldcore_vaultbox'; tx: number; ty: number }
  | { type: 'place_worldcore_fish_archive'; tx: number; ty: number }
  | { type: 'apply_shifter_orb'; tx: number; ty: number; orbItemId: number }
  | { type: 'inspect_player'; targetPlayerId: string }
  | {
      type: 'trash_inventory_item';
      itemId: number;
      qty?: number;
      rodInstanceId?: string;
      fishInstanceId?: string;
    }
  | {
      type: 'drop_inventory_item';
      itemId: number;
      qty?: number;
      rodInstanceId?: string;
      fishInstanceId?: string;
    }
  | { type: 'upgrade_inventory_slots' }
  | {
      type: 'configure_vaultbox';
      tx: number;
      ty: number;
      action: 'deposit' | 'withdraw';
      itemId?: number;
      qty?: number;
      slotIndex?: number;
      invIndex?: number;
      rodInstanceId?: string;
      fishInstanceId?: string;
    }
  | {
      type: 'configure_display_block';
      tx: number;
      ty: number;
      action: 'store' | 'withdraw';
      itemId?: number;
      invIndex?: number;
      rodInstanceId?: string;
      fishInstanceId?: string;
    }
  | {
      type: 'configure_guestbook';
      tx: number;
      ty: number;
      action: 'post' | 'edit_title' | 'delete_entry' | 'wipe';
      message?: string;
      text?: string;
      title?: string;
      entryId?: string;
    }
  | {
      type: 'configure_fish_archive';
      tx: number;
      ty: number;
      action: 'deposit' | 'deposit_all' | 'withdraw';
      itemId?: number;
      fishInstanceId?: string;
      invIndex?: number;
    }
  | { type: 'reel_fishing' }
  | {
      type: 'exchange_action';
      action: 'list' | 'post' | 'buy' | 'cancel' | 'claim_wl';
      itemId?: number;
      bundleSize?: number;
      bundles?: number;
      priceWl?: number;
      listingId?: string;
      txId?: string;
    }
  | { type: 'plow_tile'; tx: number; ty: number; adminEdit?: boolean }
  | {
      type: 'vendor_action';
      action:
        | 'reclaim_hoe'
        | 'buy_hoe'
        | 'buy_seed'
        | 'sell_crop'
        | 'sell_all_crops'
        | 'sell_cart'
        | 'buy_pixobyte';
      itemId?: number;
      qty?: number;
      currency?: 'gems' | 'alterbits' | 'digibits';
      cart?: Array<{ itemId: number; qty: number }>;
    }
  | {
      type: 'configure_door';
      tx: number;
      ty: number;
      targetX: number;
      targetY: number;
      label?: string;
    }
  | { type: 'use_door'; tx: number; ty: number }
  | { type: 'nexus_teleport'; targetX: number; targetY: number; label?: string }
  | { type: 'admin_list_entities' }
  | {
      type: 'admin_teleport_entity';
      entityKind: 'player' | 'npc';
      entityId: string;
      targetTx?: number;
      targetTy?: number;
      summon?: boolean;
    }
  | {
      type: 'manage_announcement';
      action: import('./announcements.ts').AnnouncementManageAction;
      id?: string;
      direction?: 'up' | 'down';
      status?: import('./announcements.ts').AnnouncementStatus;
      broadcastToast?: boolean;
      announcement?: Partial<import('./announcements.ts').AnnouncementMutationInput>;
    }
  | {
      type: 'presence_state';
      state: 'active' | 'background' | 'afk';
    };

export type ClientMessage = ClientMessagePayload & ClientMessageMeta;

export type ServerMessage =
  | {
      type: 'welcome';
      playerId: string;
      playerName: string;
      email: string;
      role: UserRole;
      gems: number;
      alterbits: number;
      pixobytes?: number;
      xp: number;
      level: number;
      cropMasteryXp: number;
      cropMasteryLevel: number;
      farmablockMasteryXp: number;
      farmablockMasteryLevel: number;
      inventory: InventorySlot[];
      equipped: EquippedWearables;
      stats: Record<PlayerStatKey, number>;
      claimedAchievements: string[];
      friends: FriendEntry[];
      incomingRequests: FriendRequestEntry[];
      favoriteWorlds: string[];
      recentWorlds: string[];
      activeBuffs: ActiveBuff[];
      unclaimedWl: number;
      hasClaimedStarterLootbox?: boolean;
      maxInventorySlots?: number;
      ownedWorldName?: string | null;
      riftCompletions?: Record<number, number>;
      riftPermits?: Record<number, boolean>;
      fishingScore?: number;
      isTestingAccount?: boolean;
      serverInfo?: ServerIdentityInfo;
      gameConfig: GameConfig;
      exchange: ExchangeSnapshot;
      announcements?: import('./announcements.ts').GameAnnouncement[];
      sessionToken?: string;
    }
  | {
      type: 'pong';
      clientTime: number;
      serverTime: number;
      worldName?: string | null;
      worldRevision?: number | null;
      playerCount?: number;
      authenticated?: boolean;
      sessionExpiresAt?: number | null;
    }
  | {
      type: 'action_ack';
      ackId: string;
      actionType: ClientMessagePayload['type'];
      ok: boolean;
      serverTime: number;
      worldName: string | null;
      worldRevision: number | null;
      pose?: ResumePosition;
      errorMessage?: string;
    }
  | { type: 'auth_error'; message: string }
  | { type: 'config_updated'; gameConfig: GameConfig; notice?: string }
  | {
      type: 'world_joined';
      world: WorldState;
      players: RemotePlayerState[];
      drops: WorldDrop[];
      chatHistory: ChatMessage[];
      resumed?: boolean;
    }
  | {
      type: 'presence_sync';
      worldName: string;
      players: RemotePlayerState[];
      drops: WorldDrop[];
      revision: number;
    }
  | { type: 'world_error'; message: string }
  | { type: 'player_joined'; player: RemotePlayerState }
  | { type: 'player_left'; playerId: string }
  | { type: 'player_moved'; player: RemotePlayerState }
  | {
      type: 'tile_damaged';
      tx: number;
      ty: number;
      hits: number;
      maxHits: number;
      layer: 'fg' | 'bg' | 'plant';
    }
  | {
      type: 'tile_updated';
      tx: number;
      ty: number;
      fg: number;
      bg: number;
      fluidType?: number;
      fluidLevel?: number;
      plant: PlantedTree | null;
      worldLock?: WorldLockRecord | null;
      areaLock?: AreaLockRecord | null;
      shareLock?: ShareLockRecord | null;
      vendingMachine?: VendingMachineRecord | null;
      furnace?: FurnaceRecord | null;
      oreCrusher?: OreCrusherRecord | null;
      bfgCollector?: BfgCollectorRecord | null;
      seedPot?: SeedPotRecord | null;
      matteragenEngine?: MatteragenRecord | null;
      atmMachine?: AtmMachineRecord | null;
      vaultbox?: VaultboxRecord | null;
      displayBlock?: DisplayBlockRecord | null;
      guestbook?: GuestbookRecord | null;
      fishArchive?: FishArchiveRecord | null;
      mannequin?: MannequinRecord | null;
      signText?: string | null;
      doorLink?: DoorLinkRecord | null;
      revision: number;
    }
  | { type: 'fluid_delta'; deltas: FluidDelta[] }
  | { type: 'drop_spawned'; drop: WorldDrop }
  | { type: 'drop_removed'; dropId: string }
  | {
      type: 'profile_updated';
      gems: number;
      alterbits: number;
      pixobytes?: number;
      xp: number;
      level: number;
      cropMasteryXp: number;
      cropMasteryLevel: number;
      farmablockMasteryXp: number;
      farmablockMasteryLevel: number;
      role: UserRole;
      email: string;
      inventory: InventorySlot[];
      equipped: EquippedWearables;
      stats: Record<PlayerStatKey, number>;
      claimedAchievements: string[];
      friends: FriendEntry[];
      incomingRequests: FriendRequestEntry[];
      favoriteWorlds: string[];
      recentWorlds: string[];
      activeBuffs: ActiveBuff[];
      unclaimedWl: number;
      hasClaimedStarterLootbox?: boolean;
      maxInventorySlots?: number;
      ownedWorldName?: string | null;
      riftCompletions?: Record<number, number>;
      riftPermits?: Record<number, boolean>;
      fishingScore?: number;
      isTestingAccount?: boolean;
      serverInfo?: ServerIdentityInfo;
      notice?: string;
    }
  | {
      type: 'rift_progress_updated';
      worldName: string;
      riftTier: number;
      riftOresMined: number;
      riftOreQuota: number;
      riftTotalOres: number;
      riftCompleted: boolean;
    }
  | { type: 'player_profile'; profile: PublicPlayerProfile }
  | { type: 'world_xp_updated'; worldName: string; worldXp: number; worldLevel: number; coreTokens?: number; hasFurnaceExpansion?: boolean; hasVaultboxExpansion?: boolean; hasFishArchiveExpansion?: boolean }
  | {
      type: 'homeworld_state_updated';
      worldName: string;
      homeworldSchemaVersion: number;
      sizeTier: number;
      buildWidth: number;
      buildHeight: number;
      fertilityLevel: number;
      powerCapacityLevel: number;
      reservoir: import('./homeworld.ts').HomeworldReservoirState;
      coreTokens?: number;
      worldLevel?: number;
      worldXp?: number;
      revision: number;
      notice?: string;
    }
  | {
      type: 'world_resized';
      world: WorldState;
      notice?: string;
    }
  | { type: 'world_scenery_updated'; worldName: string; sceneryTheme: WorldSceneryTheme; orbItemId?: number; appliedByName?: string }
  | { type: 'player_teleported'; tx: number; ty: number; notice?: string }
  | { type: 'chat_message'; message: ChatMessage }
  | { type: 'player_typing'; playerId: string; isTyping: boolean }
  | { type: 'worlds_list'; worlds: WorldSummary[] }
  | {
      type: 'fishing_started';
      cast: FishingCastState;
      modifiers?: FishingModifiers;
      waitDurationSec?: number;
      bitePayload?: FishingBitePayload;
    }
  | {
      type: 'fishing_bite';
      playerId: string;
      bobberTx: number;
      bobberTy: number;
      depthTier: LiquidPoolInfo['depthTier'];
      effectiveDepth?: number;
      bitePayload?: FishingBitePayload;
      modifiers?: FishingModifiers;
    }
  | {
      type: 'fishing_progress';
      playerId: string;
      progress: number;
      lineTension: number;
      bobberOffset: number;
      fightPattern: FishFightPattern;
    }
  | {
      type: 'fishing_ended';
      playerId: string;
      caughtItemId?: number;
      caughtName?: string;
      depthTier?: LiquidPoolInfo['depthTier'];
      weightGrams?: number;
      sizeTier?: FishSizeTier;
      caughtDepth?: number;
      gemValue?: number;
      fishingScoreGain?: number;
      isInstantCatch?: boolean;
      reason?: string;
    }
  | { type: 'exchange_updated'; exchange: ExchangeSnapshot }
  | { type: 'mine_shaft_expired'; worldName: string; message: string }
  | {
      type: 'world_entities';
      worldName: string;
      worldWidth: number;
      worldHeight: number;
      adminTx: number;
      adminTy: number;
      entities: WorldEntityDescriptor[];
      notice?: string;
    }
  | {
      type: 'announcements_updated';
      announcements: import('./announcements.ts').GameAnnouncement[];
      notice?: string;
      broadcastBanner?: import('./announcements.ts').AnnouncementBroadcastBanner;
    }
  | {
      type: 'session_kicked';
      reason:
        | 'other_device'
        | 'background_timeout'
        | 'server_shutdown'
        | 'session_expired'
        | 'kicked_from_server'
        | 'banned_from_server';
      message: string;
    }
  | {
      type: 'world_kicked';
      reason: 'afk_timeout' | 'world_closed';
      message: string;
    };

export type ConnectionPhase = 'connected' | 'reconnecting' | 'disconnected';
export type DisconnectReason =
  | 'network_lost'
  | 'other_device'
  | 'background_timeout'
  | 'server_shutdown'
  | 'session_expired'
  | 'kicked_from_server'
  | 'banned_from_server'
  | 'manual';

export interface ConnectionStateInfo {
  phase: ConnectionPhase;
  attempt: number;
  maxAttempts: number;
  reason?: DisconnectReason;
  message?: string;
}

interface QueuedClientMessage {
  msg: ClientMessage;
  queuedAt: number;
}

interface PendingAckRecord {
  type: ClientMessagePayload['type'];
  sentAt: number;
  worldName: string | null;
}

const MAX_RECONNECT_ATTEMPTS = 4;
const BACKGROUND_CUTOFF_MS = 20_000;

export class GameSocketClient {
  private ws: WebSocket | null = null;
  private localChannel: { send: (msg: ClientMessage) => void; close: () => void } | null = null;
  private listeners = new Set<(msg: ServerMessage) => void>();
  private statusListeners = new Set<(connected: boolean) => void>();
  private stateListeners = new Set<(state: ConnectionStateInfo) => void>();
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private backgroundTimer: number | null = null;
  private reconnectAttempts = 0;
  private lastMessageReceivedAt = 0;
  private lastPongAt = 0;
  private latencyMs: number | null = null;
  private helloPayload: { token: string } | null = null;
  private wsSessionToken: string | null = null;
  private activeWorldName: string | null = null;
  private currentWorldRevision = 0;
  private lastLocalPose: ResumePosition | undefined = undefined;
  private pendingQueue: QueuedClientMessage[] = [];
  private pendingAcks = new Map<string, PendingAckRecord>();
  private nextAckSeq = 1;
  private lastAckTimeoutCheckAt = 0;
  private lifecycleBound = false;
  private suppressAutoReconnect = false;
  private disconnectBeaconSent = false;
  public connected = false;
  private connectionState: ConnectionStateInfo = {
    phase: 'disconnected',
    attempt: 0,
    maxAttempts: MAX_RECONNECT_ATTEMPTS,
  };

  private readonly handleOnline = () => {
    if (this.helloPayload && !this.connected && !this.suppressAutoReconnect) {
      this.reconnectNow();
    }
  };

  private readonly handleOffline = () => {
    if (isOfflineLocalMode() || this.localChannel) return;
    if (!this.helloPayload) return;
    this.stopHeartbeat();
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close(4000, 'Offline');
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.wsSessionToken = null;
    this.setConnectedState(false);
    if (!this.suppressAutoReconnect) {
      this.setConnectionState({
        phase: 'reconnecting',
        attempt: Math.max(1, this.reconnectAttempts + 1),
        maxAttempts: MAX_RECONNECT_ATTEMPTS,
        reason: 'network_lost',
        message: 'Network signal lost. Waiting to reconnect — all progress is saved.',
      });
      this.scheduleReconnect();
    }
  };

  private readonly handlePageHide = () => {
    this.sendDisconnectBeacon();
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      try {
        this.ws.onclose = null;
        this.ws.close(1000, 'Client page hidden/closed');
      } catch {
        // ignore
      }
      this.ws = null;
    }
  };

  private readonly handleVisibilityOrFocus = () => {
    if (isOfflineLocalMode() || this.localChannel) {
      // Local in-process server stays alive across Android WebView background/foreground transitions
      this.clearBackgroundCutoffTimer();
      if (this.helloPayload && !this.suppressAutoReconnect && (!this.connected || !this.localChannel)) {
        this.openSocket();
      }
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      if (!this.helloPayload) return;
      if (this.ws && this.ws.readyState === WebSocket.OPEN && this.wsSessionToken) {
        this.send({ type: 'presence_state', state: 'background' });
      }
      this.startBackgroundCutoffTimer();
      return;
    }

    // Returned to foreground
    this.clearBackgroundCutoffTimer();
    if (!this.helloPayload) return;
    if (this.suppressAutoReconnect) {
      // User was cleanly disconnected (e.g. background timeout or other device); let UI show clean Reconnect prompt
      return;
    }
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.reconnectNow();
    } else {
      if (this.wsSessionToken) {
        this.send({ type: 'presence_state', state: 'active' });
      }
      // Immediately verify liveness and world revision when tab returns to foreground
      this.sendHeartbeatPing();
    }
  };

  constructor() {
    this.bindBrowserLifecycle();
  }

  private clearBackgroundCutoffTimer() {
    if (this.backgroundTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.backgroundTimer);
      this.backgroundTimer = null;
    }
  }

  private startBackgroundCutoffTimer() {
    if (typeof window === 'undefined' || this.backgroundTimer !== null) return;
    this.backgroundTimer = window.setTimeout(() => {
      this.backgroundTimer = null;
      if (typeof document !== 'undefined' && document.visibilityState !== 'hidden') return;
      if (!this.helloPayload) return;
      // Cleanly save & disconnect after 20s in background (Pixel Worlds / Growtopia mobile style)
      this.suppressAutoReconnect = true;
      this.stopHeartbeat();
      if (this.reconnectTimer !== null) {
        window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.sendDisconnectBeacon();
      if (this.ws) {
        try {
          this.ws.onclose = null;
          this.ws.onerror = null;
          this.ws.close(1000, 'Background cutoff');
        } catch {
          // ignore
        }
        this.ws = null;
      }
      this.wsSessionToken = null;
      this.setConnectedState(false);
      this.setConnectionState({
        phase: 'disconnected',
        attempt: 0,
        maxAttempts: MAX_RECONNECT_ATTEMPTS,
        reason: 'background_timeout',
        message: 'Paused while in background. All progress was saved.',
      });
    }, BACKGROUND_CUTOFF_MS);
  }

  private sendDisconnectBeacon() {
    if (isOfflineLocalMode() || this.localChannel) return;
    if (this.disconnectBeaconSent || typeof navigator === 'undefined') return;
    const token = this.helloPayload?.token;
    const wsSessionToken = this.wsSessionToken;
    if (!token && !wsSessionToken) return;
    this.disconnectBeaconSent = true;
    const payload = JSON.stringify({
      ...(wsSessionToken ? { wsSessionToken } : {}),
      ...(token ? { token } : {}),
    });
    const disconnectUrl = resolveApiUrl('/api/session/disconnect');
    try {
      if (typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon(disconnectUrl, blob);
        return;
      }
    } catch {
      // fall back to keepalive fetch
    }
    try {
      void fetch(disconnectUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch {
      // ignore
    }
  }

  private bindBrowserLifecycle() {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
    window.addEventListener('focus', this.handleVisibilityOrFocus);
    window.addEventListener('pagehide', this.handlePageHide);
    window.addEventListener('beforeunload', this.handlePageHide);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityOrFocus);
    }
  }

  private unbindBrowserLifecycle() {
    if (!this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = false;
    this.clearBackgroundCutoffTimer();
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    window.removeEventListener('focus', this.handleVisibilityOrFocus);
    window.removeEventListener('pagehide', this.handlePageHide);
    window.removeEventListener('beforeunload', this.handlePageHide);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityOrFocus);
    }
  }

  connectWithToken(token: string) {
    const cleanToken = token.trim();
    if (!cleanToken) return;
    this.bindBrowserLifecycle();
    this.helloPayload = { token: cleanToken };
    this.wsSessionToken = null;
    this.suppressAutoReconnect = false;
    this.disconnectBeaconSent = false;
    this.reconnectAttempts = 0;
    if (isOfflineLocalMode() && this.localChannel) {
      this.localChannel.send({ type: 'hello', token: cleanToken });
      return;
    }
    if (!isOfflineLocalMode() && this.localChannel) {
      try {
        this.localChannel.close();
      } catch {
        // ignore
      }
      this.localChannel = null;
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'hello', token: cleanToken }));
      }
      return;
    }
    this.openSocket();
  }

  reconnectNow() {
    if (!this.helloPayload) return;
    this.suppressAutoReconnect = false;
    this.disconnectBeaconSent = false;
    this.clearBackgroundCutoffTimer();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempts = 0;
    this.pendingAcks.clear();
    if (this.localChannel) {
      try {
        this.localChannel.close();
      } catch {
        // ignore
      }
      this.localChannel = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.setConnectedState(false);
    this.setConnectionState({
      phase: 'reconnecting',
      attempt: 1,
      maxAttempts: MAX_RECONNECT_ATTEMPTS,
      reason: 'network_lost',
      message: isOfflineLocalMode()
        ? 'Reconnecting to Offline Local Host...'
        : 'Reconnecting to Alteria — all progress is saved.',
    });
    this.openSocket();
  }

  private setConnectedState(next: boolean) {
    if (this.connected === next) return;
    this.connected = next;
    this.statusListeners.forEach((cb) => cb(next));
  }

  private setConnectionState(next: ConnectionStateInfo) {
    this.connectionState = next;
    this.stateListeners.forEach((cb) => cb(next));
  }

  private sendHeartbeatPing() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'ping',
        clientTime: Date.now(),
        clientRevision: this.currentWorldRevision,
        ...(this.wsSessionToken ? { sessionToken: this.wsSessionToken } : {}),
      })
    );
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    if (typeof window === 'undefined') return;
    this.lastMessageReceivedAt = Date.now();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.suppressAutoReconnect) {
        this.stopHeartbeat();
        return;
      }
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        if (this.helloPayload && (!this.ws || this.ws.readyState === WebSocket.CLOSED)) {
          this.setConnectedState(false);
          this.scheduleReconnect();
        }
        return;
      }

      const now = Date.now();
      const silenceMs = now - this.lastMessageReceivedAt;
      if (silenceMs > 12000) {
        // Stale half-open connection detected — force clean reconnect
        this.reconnectNow();
        return;
      }

      // Check for overdue unacknowledged client actions
      let oldestDiscreteAckAge = 0;
      for (const [ackId, rec] of this.pendingAcks.entries()) {
        const age = now - rec.sentAt;
        if (age > 10000) {
          this.pendingAcks.delete(ackId);
          continue;
        }
        if (rec.type !== 'move' && age > oldestDiscreteAckAge) {
          oldestDiscreteAckAge = age;
        }
      }

      if (oldestDiscreteAckAge > 5500 && now - this.lastAckTimeoutCheckAt > 4000) {
        this.lastAckTimeoutCheckAt = now;
        if (this.activeWorldName) {
          this.joinWorld(this.activeWorldName, this.lastLocalPose);
        }
      }

      this.sendHeartbeatPing();
    }, 3000);
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private scheduleReconnect() {
    if (typeof window === 'undefined' || !this.helloPayload || this.suppressAutoReconnect) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      // Do not hammer reconnect attempts while tab/app is hidden in the background
      return;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.setConnectionState({
        phase: 'disconnected',
        attempt: this.reconnectAttempts,
        maxAttempts: MAX_RECONNECT_ATTEMPTS,
        reason: 'network_lost',
        message: 'Connection lost. All progress was saved — tap Reconnect when ready.',
      });
      return;
    }
    const delays = [900, 1800, 3200, 5000];
    const baseDelay = delays[Math.min(delays.length - 1, this.reconnectAttempts)];
    const jitter = Math.floor(Math.random() * 200);
    this.reconnectAttempts += 1;
    this.setConnectionState({
      phase: 'reconnecting',
      attempt: this.reconnectAttempts,
      maxAttempts: MAX_RECONNECT_ATTEMPTS,
      reason: 'network_lost',
      message: `Connection lost — Reconnecting (${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})...`,
    });
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.helloPayload && !this.suppressAutoReconnect) {
        this.openSocket();
      }
    }, Math.round(baseDelay + jitter));
  }

  private prepareOutboundMessage(msg: ClientMessage): ClientMessage {
    if (msg.type === 'hello' || msg.type === 'ping') {
      return msg;
    }
    const ackId = msg.ackId ?? `ack_${this.nextAckSeq++}_${Date.now().toString(36)}`;
    return {
      ...msg,
      ackId,
      clientRevision: msg.clientRevision ?? this.currentWorldRevision,
      ...(this.wsSessionToken ? { sessionToken: this.wsSessionToken } : {}),
    };
  }

  private trackPendingAck(msg: ClientMessage) {
    if (!msg.ackId || msg.type === 'hello' || msg.type === 'ping' || msg.type === 'chat_typing') return;
    this.pendingAcks.set(msg.ackId, {
      type: msg.type,
      sentAt: Date.now(),
      worldName: this.activeWorldName,
    });
    if (this.pendingAcks.size > 256) {
      const oldestKey = this.pendingAcks.keys().next().value;
      if (oldestKey) this.pendingAcks.delete(oldestKey);
    }
  }

  private handleIncomingMessage(msg: ServerMessage) {
    this.lastMessageReceivedAt = Date.now();
    if (msg.type === 'welcome') {
      this.wsSessionToken = msg.sessionToken ?? null;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        this.send({ type: 'presence_state', state: 'background' });
      }
      if (this.activeWorldName) {
        this.send({
          type: 'join_world',
          worldName: this.activeWorldName,
          resumePosition: this.lastLocalPose,
        });
      } else {
        this.flushPendingQueue();
      }
    } else if (msg.type === 'world_joined') {
      this.activeWorldName = msg.world.name;
      this.currentWorldRevision = msg.world.revision ?? 0;
      this.pendingAcks.clear();
      this.flushPendingQueue();
    } else if (msg.type === 'world_kicked') {
      this.activeWorldName = null;
      this.lastLocalPose = undefined;
      this.currentWorldRevision = 0;
      this.pendingAcks.clear();
    } else if (msg.type === 'session_kicked') {
      this.suppressAutoReconnect = true;
      this.stopHeartbeat();
      this.clearBackgroundCutoffTimer();
      if (this.reconnectTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.wsSessionToken = null;
      this.pendingAcks.clear();
      if (msg.reason === 'other_device' || msg.reason === 'session_expired') {
        this.helloPayload = null;
        this.activeWorldName = null;
        this.lastLocalPose = undefined;
      }
      this.setConnectedState(false);
      this.setConnectionState({
        phase: 'disconnected',
        attempt: 0,
        maxAttempts: MAX_RECONNECT_ATTEMPTS,
        reason: msg.reason,
        message: msg.message,
      });
    } else if (msg.type === 'tile_updated' || msg.type === 'homeworld_state_updated') {
      if (typeof msg.revision === 'number' && msg.revision > this.currentWorldRevision) {
        this.currentWorldRevision = msg.revision;
      }
    } else if (msg.type === 'world_resized') {
      if (typeof msg.world?.revision === 'number' && msg.world.revision > this.currentWorldRevision) {
        this.currentWorldRevision = msg.world.revision;
      }
    } else if (msg.type === 'action_ack') {
      this.pendingAcks.delete(msg.ackId);
    } else if (msg.type === 'pong') {
      this.lastPongAt = Date.now();
      this.latencyMs = Math.max(0, this.lastPongAt - msg.clientTime);
      if (msg.authenticated === false && this.helloPayload) {
        if (this.localChannel) {
          this.localChannel.send({ type: 'hello', token: this.helloPayload.token });
        } else if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'hello', token: this.helloPayload.token }));
        }
      }
    } else if (msg.type === 'auth_error') {
      this.suppressAutoReconnect = true;
      this.wsSessionToken = null;
      this.helloPayload = null;
      this.activeWorldName = null;
      this.pendingAcks.clear();
      this.setConnectionState({
        phase: 'disconnected',
        attempt: 0,
        maxAttempts: MAX_RECONNECT_ATTEMPTS,
        reason: 'session_expired',
        message: msg.message,
      });
    }
    this.listeners.forEach((cb) => cb(msg));
  }

  private flushPendingQueue() {
    const canSendLocal = Boolean(this.localChannel && this.wsSessionToken);
    const canSendWs = Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
    if ((!canSendLocal && !canSendWs) || this.pendingQueue.length === 0) return;
    const cutoff = Date.now() - 15000;
    const items = this.pendingQueue.splice(0, this.pendingQueue.length);
    for (const item of items) {
      if (item.queuedAt >= cutoff) {
        const prepared = this.prepareOutboundMessage(item.msg);
        this.trackPendingAck(prepared);
        if (this.localChannel) {
          this.localChannel.send(prepared);
        } else if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify(prepared));
        }
      }
    }
  }

  private openSocket() {
    if (typeof window === 'undefined') return;
    if (isOfflineLocalMode()) {
      if (this.localChannel) return;
      const channel = localVirtualServer.connectSocket((msg) => {
        if (this.localChannel !== channel) return;
        this.handleIncomingMessage(msg);
      });
      this.localChannel = channel;
      this.reconnectAttempts = 0;
      this.disconnectBeaconSent = false;
      this.lastMessageReceivedAt = Date.now();
      this.wsSessionToken = null;
      this.setConnectedState(true);
      this.setConnectionState({
        phase: 'connected',
        attempt: 0,
        maxAttempts: MAX_RECONNECT_ATTEMPTS,
      });
      if (this.helloPayload) {
        channel.send({ type: 'hello', token: this.helloPayload.token });
      }
      return;
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const url = resolveWsUrl();
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.reconnectAttempts = 0;
      this.disconnectBeaconSent = false;
      this.lastMessageReceivedAt = Date.now();
      this.wsSessionToken = null;
      this.setConnectedState(true);
      this.setConnectionState({
        phase: 'connected',
        attempt: 0,
        maxAttempts: MAX_RECONNECT_ATTEMPTS,
      });
      this.startHeartbeat();
      if (this.helloPayload) {
        ws.send(JSON.stringify({ type: 'hello', token: this.helloPayload.token }));
      }
    };

    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      try {
        const msg = JSON.parse(ev.data) as ServerMessage;
        this.handleIncomingMessage(msg);
      } catch {
        // Ignore malformed server frame
      }
    };


    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.wsSessionToken = null;
      this.stopHeartbeat();
      this.setConnectedState(false);
      if (!this.suppressAutoReconnect) {
        this.scheduleReconnect();
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  }

  updateLocalPose(pose: ResumePosition) {
    this.lastLocalPose = pose;
  }

  getActiveWorldName(): string | null {
    return this.activeWorldName;
  }

  getConnectionDiagnostics() {
    return {
      connected: this.connected,
      readyState: this.localChannel ? WebSocket.OPEN : (this.ws?.readyState ?? WebSocket.CLOSED),
      latencyMs: this.localChannel ? 0 : this.latencyMs,
      lastPongAt: this.lastPongAt,
      pendingAckCount: this.pendingAcks.size,
      worldRevision: this.currentWorldRevision,
      hasSessionToken: Boolean(this.wsSessionToken),
    };
  }

  joinWorld(worldName: string, resumePosition?: ResumePosition) {
    const clean = worldName.trim().toUpperCase();
    if (this.activeWorldName !== clean) {
      this.lastLocalPose = resumePosition;
    }
    this.activeWorldName = clean;
    this.send({
      type: 'join_world',
      worldName: clean,
      resumePosition: resumePosition ?? this.lastLocalPose,
    });
  }

  leaveWorld(options?: { cleanupTemporary?: boolean }) {
    this.activeWorldName = null;
    this.lastLocalPose = undefined;
    this.currentWorldRevision = 0;
    this.pendingAcks.clear();
    this.send({
      type: 'leave_world',
      ...(options?.cleanupTemporary ? { cleanupTemporary: true } : {}),
    });
  }

  send(msg: ClientMessage) {
    if (msg.type === 'move') {
      this.lastLocalPose = {
        x: msg.x,
        y: msg.y,
        vx: msg.vx,
        vy: msg.vy,
        facing: msg.facing,
        grounded: msg.grounded,
      };
    }
    const prepared = this.prepareOutboundMessage(msg);
    if (this.localChannel && this.wsSessionToken) {
      this.trackPendingAck(prepared);
      this.localChannel.send(prepared);
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.wsSessionToken) {
      this.trackPendingAck(prepared);
      this.ws.send(JSON.stringify(prepared));
      return;
    }
    // Buffer discrete user actions during brief reconnect windows
    if (
      prepared.type !== 'move' &&
      prepared.type !== 'ping' &&
      prepared.type !== 'hello' &&
      prepared.type !== 'join_world' &&
      prepared.type !== 'presence_state' &&
      prepared.type !== 'chat_typing'
    ) {
      this.pendingQueue.push({ msg: prepared, queuedAt: Date.now() });
      if (this.pendingQueue.length > 32) {
        this.pendingQueue.shift();
      }
    }
    if (this.helloPayload && !this.localChannel && (!this.ws || this.ws.readyState === WebSocket.CLOSED)) {
      this.scheduleReconnect();
    }
  }

  onMessage(cb: (msg: ServerMessage) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  onStatus(cb: (connected: boolean) => void): () => void {
    this.statusListeners.add(cb);
    return () => this.statusListeners.delete(cb);
  }

  onConnectionState(cb: (state: ConnectionStateInfo) => void): () => void {
    this.stateListeners.add(cb);
    cb(this.connectionState);
    return () => this.stateListeners.delete(cb);
  }

  getConnectionState(): ConnectionStateInfo {
    return this.connectionState;
  }

  disconnect() {
    this.suppressAutoReconnect = true;
    this.stopHeartbeat();
    this.unbindBrowserLifecycle();
    if (this.reconnectTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.helloPayload = null;
    this.wsSessionToken = null;
    this.activeWorldName = null;
    this.currentWorldRevision = 0;
    this.lastLocalPose = undefined;
    this.pendingQueue = [];
    this.pendingAcks.clear();
    this.setConnectedState(false);
    this.setConnectionState({
      phase: 'disconnected',
      attempt: 0,
      maxAttempts: MAX_RECONNECT_ATTEMPTS,
      reason: 'manual',
    });
    if (this.localChannel) {
      try {
        this.localChannel.close();
      } catch {
        // ignore
      }
      this.localChannel = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close(1000, 'Signed out');
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}

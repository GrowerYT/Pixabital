import type { CoreTokenSource } from '../../src/game/catalog.ts';
import type { GameConfig } from '../../src/game/config.ts';
import type { FishSizeTier, RodHandlingQualityLevel } from '../../src/game/fishing.ts';
import type {
  ExchangeSnapshot,
  InventorySlot,
  ResumePosition,
  WorldEntityDescriptor,
} from '../../src/game/network.ts';
import type { VaultboxSlot, WorldState } from '../../src/game/worldGen.ts';
import type { CredentialRecord, LiveWorld, PlayerAccount } from '../worldStore.ts';

export interface WorldXpUpdate {
  worldXp: number;
  worldLevel: number;
  coreTokens: number;
  leveledUp: boolean;
}

/**
 * Dependency-injected boundary passed from AuthoritativeWorldStore to extracted
 * domain services so business logic stays modular while preserving single-writer state.
 */
export interface WorldStoreServiceContext {
  worlds: Map<string, LiveWorld>;
  lastChatAt: Map<string, number>;
  lastKnownPositions: Map<string, { pose: ResumePosition; savedAt: number }>;
  getGameConfig: () => GameConfig;
  resetGameConfig: () => void;
  getExchangeState: () => ExchangeSnapshot;
  saveExchange: () => void;
  addInventory: (
    account: PlayerAccount,
    itemId: number,
    qty: number,
    opts?: { rodHandlingQuality?: RodHandlingQualityLevel }
  ) => boolean;
  addInventoryPartial: (
    account: PlayerAccount,
    itemId: number,
    qty: number,
    opts?: { rodHandlingQuality?: RodHandlingQualityLevel }
  ) => { added: number; remaining: number };
  addFishInventorySlot: (
    account: PlayerAccount,
    fishItemId: number,
    weightGrams: number,
    sizeTier: FishSizeTier,
    caughtDepth: number,
    explicitGemValue?: number,
    existingInstanceId?: string
  ) => { ok: true; slot: InventorySlot } | { ok: false; message: string };
  consumeInventory: (account: PlayerAccount, itemId: number, qty: number) => boolean;
  canFitInventory: (
    account: PlayerAccount,
    items: Array<{ itemId: number; qty: number }>
  ) => { ok: true } | { ok: false; reason: string };
  getMaxBackpackSlots: (account: PlayerAccount) => number;
  getBackpackSlotCount: (account: PlayerAccount) => number;
  getWardrobeSlotCount: (account: PlayerAccount) => number;
  compactVaultboxSlots: (slots?: (VaultboxSlot | null)[]) => (VaultboxSlot | null)[];
  playerHasFarmingHoeAnywhere: (account: PlayerAccount) => boolean;
  saveWorld: (live: LiveWorld) => void;
  savePlayer: (account: PlayerAccount) => void;
  tryAwardCoreToken: (
    live: LiveWorld,
    account: PlayerAccount,
    source: CoreTokenSource
  ) => boolean;
  awardWorldXp: (
    live: LiveWorld,
    account: PlayerAccount,
    gained: number
  ) => WorldXpUpdate | null;
  findPlayerByNameOrId: (query: string) => PlayerAccount | null;
  loadPlayerById: (id: string) => PlayerAccount | null;
  listAllPlayerAccounts: () => PlayerAccount[];
  setCredentialRoleForPlayer: (account: PlayerAccount, role: 'player' | 'admin') => void;
  getUserPersonalWorld: (userId: string) => string | null;
  getCredentialForPlayer: (account: PlayerAccount) => CredentialRecord | undefined;
  getOrCreateWorld: (rawName: string) => LiveWorld;
  hydrateWorldDefaults: (state: WorldState) => WorldState;
  seedInitialFluidFrontier: (state: WorldState) => Set<string>;
  clearTileMetadata: (live: LiveWorld, tx: number, ty: number) => void;
  applyAdminTileSet: (
    live: LiveWorld,
    tx: number,
    ty: number,
    itemId: number,
    layer?: 'fg' | 'bg' | 'both',
    actorId?: string,
    actorName?: string
  ) => boolean;
  listWorldEntities: (
    live: LiveWorld,
    callerAccount?: PlayerAccount
  ) => {
    worldName: string;
    worldWidth: number;
    worldHeight: number;
    adminTx: number;
    adminTy: number;
    entities: WorldEntityDescriptor[];
  };
  recordPlayerPose: (worldName: string, playerId: string, pose: ResumePosition) => void;
}

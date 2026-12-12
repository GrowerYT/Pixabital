import {
  DEFAULT_VIEW_SCALE,
  MAX_PLAYER_ZOOM,
  MIN_PLAYER_ZOOM,
  PLAYER_HEIGHT,
  PLAYER_VISUAL_BODY_HALF_W,
  PLAYER_VISUAL_TOP_OFFSET,
  PLAYER_WIDTH,
  TILE_SIZE,
} from './constants.ts';
import {
  clampZoomMultiplier,
  clampZoomViewIndex,
  DEFAULT_ZOOM_MULTIPLIER,
  DEFAULT_ZOOM_VIEW,
  getZoomViewPreset,
  isEditableElement,
  resolveContinuousUniversalViewScale,
  type ZoomViewIndex,
} from './orientation.ts';
import {
  getTileJoinGroup,
  getTileJoinMode,
  isRecessedBackgroundWall,
  subscribeTextureUpdates,
  syncLiveTextureOverrides,
} from './textureOverrides.ts';
import {
  getEnhancedGeneratorCanvas,
  isEnhancedGeneratorItem,
  preloadEnhancedGeneratorSprites,
} from './generatorSprites.ts';
import { COSMIC_CANVAS_FONTS } from './uiTheme.ts';
import { drawPlantedCropStage } from './cropArt.ts';
import {
  ATM_MIN_INTERVAL_MS,
  CATALOG,
  getItemDef,
  isCropSeed,
  isShifterOrbItem,
  ITEM_IDS,
  type WorldSceneryTheme,
} from './catalog.ts';
import {
  cloneGameConfig,
  DEFAULT_GAME_CONFIG,
  getEffectiveItemDef,
  type GameConfig,
} from './config.ts';
import { ensureFluidArrays, type FluidDelta } from './fluids.ts';
import {
  computeAutoFloaterDepth,
  FISHING_CAST_MAX_RANGE_TILES,
  getFishVisualScale,
  getRodProfile,
  isBaitItem,
  isFishItem,
  isWithinFishingCastRange,
  measureWaterColumnDepth,
  type FishingPhase,
  type FishSizeTier,
} from './fishing.ts';
import {
  clampAirJumpsForEquipment,
  createPlayerBody,
  stepPlayerPhysics,
  type PlayerBody,
} from './physics.ts';
import {
  CRACK_STAGE_COUNT,
  getCrackOverlay,
  getMarketStandSprite,
  getPixobyteDigichangeSprite,
  getRiftTerminalSprite,
  getTileSprite,
  type EquippedWearables,
} from './pixelArt.ts';
import { DIGIBITS_ICON_SRC } from '../components/DigiBitsIcon.tsx';
import { openingFrameTick } from './openingFrameTick.ts';
import {
  computeModularPlayerRig,
  drawMannequinPedestal,
  drawModularCharacter,
  PLAYER_LOGICAL_H,
  PLAYER_LOGICAL_W,
} from './playerSpriteHD.ts';
import {
  drawWornHandToolSlashArc,
  getWornHandToolSlashVfxProfile,
} from './wearableHandItemArt.ts';
import {
  canBreakTile,
  canPlaceTile,
  canPlaceWorldCoreFishArchive,
  canPlaceWorldCoreVaultbox,
  canPlowTile,
  FISH_ARCHIVE_PLACEMENT_RADIUS,
  getCoveringAreaLock,
  getCoveringShareLock,
  getEntrancePortalAt,
  getMarketStandAt,
  getPixobyteDigichangeAt,
  getPlantGrowthState,
  getRiftTerminalAt,
  hasEditPermission,
  inBoundsWorld,
  isDoorBlock,
  isPlayerTouchingDrop,
  isWithinReach,
  tileIndexIn,
  VAULTBOX_PLACEMENT_RADIUS,
  worldHeight,
  worldWidth,
} from './rules.ts';
import { isSystemWorld } from './expansion.ts';
import {
  generateWorld,
  normalizeMannequinSlots,
  VAULTBOX_SLOT_COUNT,
  type AreaLockRecord,
  type AtmMachineRecord,
  type DisplayBlockRecord,
  type DoorLinkRecord,
  type FishArchiveRecord,
  type GuestbookRecord,
  type MannequinRecord,
  type ShareLockRecord,
  type BfgCollectorRecord,
  type FurnaceRecord,
  type MatteragenRecord,
  type OreCrusherRecord,
  type PlantedTree,
  type SeedPotRecord,
  type VaultboxRecord,
  type VendingMachineRecord,
  type WorldLockRecord,
  type WorldState,
} from './worldGen.ts';
import { soundEngine } from './audio.ts';
import { BLOCKGROVE_ART_THEME } from './artTheme.ts';
import { COSMIC_AETHER_CANVAS } from './uiTheme.ts';
import type { ActiveBuff, FishingCastState, RemotePlayerState, ResumePosition, WorldDrop } from './network.ts';
import { getGemTierSpec } from './gems.ts';
import { TerrainChunkCache } from './engineChunkCache.ts';
import { sharedTileAtlas } from './tileAtlas.ts';
import { compactActiveList, ObjectPool } from './enginePool.ts';
import { renderWorldInteractionOverlay, type BrushTrailEntry } from './engineOverlay.ts';
import {
  drawBaselineBiomeBackdrop,
  drawNexusHyperspaceBackdrop,
  drawSceneryThemeBackdrop,
  drawTitleStarryNightBackdrop,
} from './engineBackdrops.ts';
import {
  drawAtmProgressPopup,
  drawEntrancePortalEntity,
  drawGeneratorProgressPopup,
  drawMacroBobberEncounterFx,
  drawPlayerAnnouncements,
  drawPlayerSpeechCloud,
  drawPlayerTypingIndicator,
  drawSeedProgressPopup,
  getNameplateCanvas,
  getPlayerTitleCanvas,
  getSignBannerCanvas,
  type PlayerTitleCacheEntry,
} from './engineDecor.ts';
import {
  blocksJoystickBreakRay,
  buildTileRegistryContext,
  detectRegistrySmartContext,
  isRegistrySpecialBlock,
  shouldInspectOnBlockedBreak,
  shouldSmartInteractOnTap,
  type SmartContextAction,
} from './tileRegistry.ts';
import {
  HOMEWORLD_RESERVOIR_MAX_X,
  HOMEWORLD_RESERVOIR_MAX_Y,
  HOMEWORLD_RESERVOIR_MIN_X,
  HOMEWORLD_RESERVOIR_MIN_Y,
  createDefaultReservoirState,
  formatLitersFromMl,
  getProviderStatus,
  getReservoirCapacitySpec,
  isHomeworldV2,
  isInHomeworldBuildArea,
  isWaterReservoirAt,
  syncReservoirState,
  type HomeworldReservoirState,
} from './homeworld.ts';

type ParticleShape = 'shard' | 'spark' | 'ring' | 'dust' | 'plus';

interface Particle {
  active: boolean;
  shape: ParticleShape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  endSize: number;
  gravity: number;
  drag: number;
  rot: number;
  vRot: number;
  color: string;
  accentColor: string;
}

interface TileAnim {
  kind: 'hit' | 'place';
  startedAt: number;
  durationMs: number;
  dirX: number;
  dirY: number;
  itemId: number;
}

interface WorldPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface TileCrackVisual {
  hits: number;
  maxHits: number;
  expiresAt: number;
}

export interface TileInspectInfo {
  tx: number;
  ty: number;
  fgId: number;
  fgName: string;
  bgName: string;
  plantInfo?: string;
  lockInfo?: string;
  worldLock?: WorldLockRecord | null;
  areaLock?: AreaLockRecord | null;
  shareLock?: ShareLockRecord | null;
  isLandlord?: boolean;
  isGreensVendor?: boolean;
  isRiftTerminal?: boolean;
  isWorldCore?: boolean;
  isWaterReservoir?: boolean;
  isHomeworldV2?: boolean;
  reservoir?: HomeworldReservoirState | null;
  vendingMachine?: VendingMachineRecord | null;
  furnace?: FurnaceRecord | null;
  oreCrusher?: OreCrusherRecord | null;
  bfgCollector?: BfgCollectorRecord | null;
  isExchangeTerminal?: boolean;
  isPixobyteDigichange?: boolean;
  isScenicModulator?: boolean;
  sceneryTheme?: WorldSceneryTheme;
  preselectedOrbItemId?: number | null;
  signText?: string | null;
  matteragenEngine?: MatteragenRecord | null;
  atmMachine?: AtmMachineRecord | null;
  vaultbox?: VaultboxRecord | null;
  displayBlock?: DisplayBlockRecord | null;
  guestbook?: GuestbookRecord | null;
  fishArchive?: FishArchiveRecord | null;
  mannequin?: MannequinRecord | null;
  bgId?: number;
  isDoor?: boolean;
  isNexusDoor?: boolean;
  doorMode?: 'use' | 'edit';
  canEditDoor?: boolean;
  canEditSign?: boolean;
  doorLink?: DoorLinkRecord | null;
}

export type { SmartContextAction };

export interface EngineCallbacks {
  onMoveSync?: (state: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    grounded: boolean;
    punching: boolean;
    placing?: boolean;
  }) => void;
  onPunchTile?: (tx: number, ty: number, toolItemId?: number, adminEdit?: boolean) => void;
  onPlaceTile?: (tx: number, ty: number, itemId: number, adminEdit?: boolean) => void;
  onPlowTile?: (tx: number, ty: number, adminEdit?: boolean) => void;
  onPickupDrop?: (dropId: string, x?: number, y?: number) => void;
  onInspectTile?: (info: TileInspectInfo | null) => void;
  onCoordsChange?: (tx: number, ty: number) => void;
  onCastFishing?: (tx: number, ty: number, rodItemId: number, baitItemId: number) => void;
  onFishingEarlyCancel?: () => void;
  onFishingActionPress?: () => void;
  onUseConsumable?: (itemId: number) => void;
  onApplyShifterOrb?: (tx: number, ty: number, orbItemId: number) => void;
  onHazardHit?: (hazard: 'acid' | 'spikes') => void;
  onUseDoor?: (tx: number, ty: number) => void;
  onUseEntrancePortal?: () => void;
  onPlaceWorldCoreVaultbox?: (tx: number, ty: number) => void;
  onPlaceWorldCoreFishArchive?: (tx: number, ty: number) => void;
  onRelocateMatteragen?: (srcTx: number, srcTy: number, dstTx: number, dstTy: number) => void;
  onInspectPlayer?: (playerId: string) => void;
  onSystemNotice?: (text: string, tone: 'info' | 'gold' | 'emerald' | 'ruby') => void;
  onContextActionChange?: (action: SmartContextAction | null) => void;
}

const MAX_PARTICLES = 280;
const MAX_POPUPS = 24;
const PUNCH_ANIM_DURATION = 0.28;
const PLACE_ANIM_DURATION = 0.24;
const PLACE_COOLDOWN = 0.24;

export class BlockgroveEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private resizeObserver: ResizeObserver;

  private mode: 'title' | 'playing' | 'paused' = 'title';
  private world: WorldState;
  private localPlayerId = 'local';
  private localPlayerName = 'Explorer';
  private localShirtColor = '#3f8fd9';
  private localRole: 'player' | 'admin' = 'player';
  private localEquipped: EquippedWearables = {};
  private body: PlayerBody;
  private selectedItemId: number = ITEM_IDS.FIST;

  private remotePlayers = new Map<string, RemotePlayerState & { renderX: number; renderY: number }>();
  private drops = new Map<string, WorldDrop>();
  private cracks = new Map<string, TileCrackVisual>();
  private pickupAttempted = new Set<string>();
  private pickupRetryAt = new Map<string, number>();
  private activeBuffs: ActiveBuff[] = [];
  private activeCasts = new Map<string, FishingCastState>();
  private selectedBaitItemId: number | null = null;
  private localFishingPhase: FishingPhase = 'IDLE_READY';
  private localFishingFishRun = false;
  private catchRevealAnims = new Map<
    string,
    {
      playerId: string;
      itemId: number;
      sizeTier?: FishSizeTier;
      isInstantCatch?: boolean;
      startWorldX: number;
      startWorldY: number;
      apexWorldX: number;
      apexWorldY: number;
      elapsedSec: number;
      durationSec: number;
      handoffAtSec: number;
      handoffTriggered: boolean;
      facing: 1 | -1;
      trailAccumSec: number;
      onHandoff?: (screenX: number, screenY: number) => void;
    }
  >();
  private escapeRevealAnims = new Map<
    string,
    {
      playerId: string;
      startWorldX: number;
      startWorldY: number;
      dirX: 1 | -1;
      elapsedSec: number;
      durationSec: number;
      trailAccumSec: number;
      completed: boolean;
      onComplete?: () => void;
    }
  >();
  private typingPlayers = new Set<string>();
  private chatBubbles = new Map<string, { text: string; startedAt: number; expiresAt: number }>();

  private camX = 0;
  private camY = 0;
  private skyGradient: CanvasGradient | null = null;
  private terrainChunks = new TerrainChunkCache(TILE_SIZE);
  private shakeTrauma = 0;
  private hitstopTimer = 0;
  private cssWidth = 960;
  private cssHeight = 540;
  private dpr = 1;

  private keysHeld = new Set<string>();
  private jumpJustPressed = false;
  private touchState = { left: false, right: false, down: false, jumpHeld: false, punchHeld: false };
  private punchStick = { active: false, dx: 0, dy: 0 };

  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseInCanvas = false;
  private mouseDown = false;
  private activePointerId: number | null = null;
  private activePointers = new Set<number>();
  private punchTimer = 0;
  private punchAnimTimer = 0;
  private placeAnimTimer = 0;
  private landAnimTimer = 0;
  private actionFacing: 1 | -1 = 1;
  private actionAimX = 48;
  private actionAimY = 0;
  private lastSyncSent = 0;
  private lastSentMoveSig = '';
  private lastCoordTx = -1;
  private lastCoordTy = -1;
  private titlePanTime = 0;
  private stepDistanceAccum = 0;
  private gameConfig: GameConfig = cloneGameConfig(DEFAULT_GAME_CONFIG);
  private viewScale = DEFAULT_VIEW_SCALE;
  private playerZoomScale = DEFAULT_VIEW_SCALE;
  private zoomViewIndex: ZoomViewIndex = DEFAULT_ZOOM_VIEW;
  private zoomMultiplier: number = DEFAULT_ZOOM_MULTIPLIER;
  private fishingMacroZoomMultiplier = 1.0;
  private localMacroEncounterActive = false;
  private macroHoldRevealActive = false;
  private hadMacroZoomForCurrentCast = false;
  private macroAnchorWorldX = 0;
  private macroAnchorWorldY = 0;
  private unsubscribeTextures: (() => void) | null = null;
  private adminWorldEdit = false;
  private adminBrushItemId: number | null = null;

  private particles: Particle[] = [];
  private particleCursor = 0;
  private tileAnims = new Map<string, TileAnim>();
  private popups: WorldPopup[] = [];
  private popupPool = new ObjectPool<WorldPopup>(
    () => ({ x: 0, y: 0, vy: 0, text: '', color: '#fff', life: 0, maxLife: 1 }),
    48
  );
  private brushTrailPool = new ObjectPool<BrushTrailEntry>(
    () => ({ tx: 0, ty: 0, kind: 'place', life: 0, maxLife: 0.2 }),
    48
  );
  private playerAnnouncements: Array<{
    text: string;
    tone: 'info' | 'gold' | 'emerald' | 'ruby';
    life: number;
    maxLife: number;
  }> = [];

  private rafId: number | null = null;
  private throttleTimerId: number | null = null;
  private pendingResizeRafId: number | null = null;
  private isRendering = false;
  private lastFrameMs = 0;
  private callbacks: EngineCallbacks;
  private nameplateCache = new Map<string, HTMLCanvasElement>();
  private playerTitleCache = new Map<string, PlayerTitleCacheEntry>();
  private wrenchIconTargets: Array<{ playerId: string; x: number; y: number; w: number; h: number }> = [];
  private digibitsCoinImg: HTMLImageElement | null = null;
  private lastTeleportAt = 0;
  private vaultboxPlacementMode = false;
  private fishArchivePlacementMode = false;
  private matteragenRelocateSource: { tx: number; ty: number } | null = null;
  private showGhostPreview = true;
  private showReachRing = true;
  private reachRingAlpha = 0;
  private lastPointerType: string = 'mouse';
  private dragStroke: {
    active: boolean;
    mode: 'place' | 'break' | 'plow' | 'interact' | null;
    lastTx: number;
    lastTy: number;
    visited: Set<string>;
    queue: Array<{ tx: number; ty: number }>;
  } = {
    active: false,
    mode: null,
    lastTx: -1,
    lastTy: -1,
    visited: new Set<string>(),
    queue: [],
  };
  private brushTrails: BrushTrailEntry[] = [];
  private currentContextAction: SmartContextAction | null = null;
  private lastContextActionKey = '';
  private portalTransition: {
    kind: 'enter' | 'leave';
    progress: number;
    duration: number;
    startX: number;
    triggered?: boolean;
  } | null = null;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = DIGIBITS_ICON_SRC;
      this.digibitsCoinImg = img;
    }

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'block w-full h-full pixelated touch-none';
    this.canvas.style.touchAction = 'none';
    this.canvas.dataset.testid = 'game-canvas';
    this.container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;

    this.world = generateWorld('START');
    this.terrainChunks.syncWorld(this.world.name, worldWidth(this.world), worldHeight(this.world));

    this.body = createPlayerBody(this.world.spawnX, this.world.spawnY);
    this.snapCameraToPlayer();

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        shape: 'shard',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.4,
        size: 4,
        endSize: 2,
        gravity: 420,
        drag: 0.98,
        rot: 0,
        vRot: 0,
        color: '#ffffff',
        accentColor: '#ffffff',
      });
    }

    this.resizeObserver = new ResizeObserver(this.scheduleResize);
    this.resizeObserver.observe(this.container);
    this.handleResize();

    this.unsubscribeTextures = subscribeTextureUpdates(() => {
      this.terrainChunks.invalidateAll();
    });
    preloadEnhancedGeneratorSprites();

    this.bindEvents();
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private scheduleResize = () => {
    if (this.pendingResizeRafId !== null) return;
    this.pendingResizeRafId = requestAnimationFrame(() => {
      this.pendingResizeRafId = null;
      this.handleResize();
    });
  };

  private handleResize() {
    const rect = this.container.getBoundingClientRect();
    const cssW = Math.max(320, Math.floor(rect.width));
    const cssH = Math.max(200, Math.floor(rect.height));
    const dpr = Math.min(3, Math.max(1, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;

    // Soft keyboard vertical compression in mobile portrait/landscape only shrinks height
    // while keeping viewport width & DPR unchanged — skip wiping the 2D canvas buffer so it
    // never flashes blank/black frames underneath overlays.
    if (
      this.cssWidth > 0 &&
      Math.abs(cssW - this.cssWidth) <= 4 &&
      this.dpr === dpr &&
      isEditableElement(activeEl)
    ) {
      return;
    }

    const physW = Math.round(cssW * dpr);
    const physH = Math.round(cssH * dpr);
    let bufferResized = false;
    if (
      this.cssWidth !== cssW ||
      this.cssHeight !== cssH ||
      this.dpr !== dpr ||
      this.canvas.width !== physW ||
      this.canvas.height !== physH
    ) {
      this.cssWidth = cssW;
      this.cssHeight = cssH;
      this.dpr = dpr;
      if (this.canvas.width !== physW || this.canvas.height !== physH) {
        this.canvas.width = physW;
        this.canvas.height = physH;
        bufferResized = true;
      }
      this.ctx.imageSmoothingEnabled = false;
      const grad = this.ctx.createLinearGradient(0, 0, 0, cssH);
      grad.addColorStop(0, '#4a9ee0');
      grad.addColorStop(0.55, '#86ccf5');
      grad.addColorStop(1, '#c8ecff');
      this.skyGradient = grad;
    }
    this.applyEffectiveViewScale();
    if (bufferResized && this.rafId !== null && !this.isRendering) {
      this.isRendering = true;
      try {
        this.render(performance.now());
      } finally {
        this.isRendering = false;
      }
    }
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearInputs);
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.onWindowResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.mouseDown) {
        this.mouseInCanvas = false;
      }
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private onWindowResize = () => {
    this.scheduleResize();
  };

  destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.throttleTimerId !== null) clearTimeout(this.throttleTimerId);
    if (this.pendingResizeRafId !== null) cancelAnimationFrame(this.pendingResizeRafId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearInputs);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.unsubscribeTextures?.();
    this.unsubscribeTextures = null;
    this.terrainChunks.dispose();
    this.canvas.remove();
  }

  private onVisibilityChange = () => {
    if (document.hidden) this.clearInputs();
  };

  public clearInputs = () => {
    this.keysHeld.clear();
    this.mouseDown = false;
    this.activePointerId = null;
    this.activePointers.clear();
    this.jumpJustPressed = false;
    this.touchState = { left: false, right: false, down: false, jumpHeld: false, punchHeld: false };
    this.punchStick = { active: false, dx: 0, dy: 0 };
    this.resetDragStroke();
  };

  private resetDragStroke() {
    this.dragStroke.active = false;
    this.dragStroke.mode = null;
    this.dragStroke.lastTx = -1;
    this.dragStroke.lastTy = -1;
    this.dragStroke.visited.clear();
    this.dragStroke.queue.length = 0;
  }

  public setCanvasHelpers(opts: { showGhostPreview?: boolean; showReachRing?: boolean }) {
    if (typeof opts.showGhostPreview === 'boolean') {
      this.showGhostPreview = opts.showGhostPreview;
    }
    if (typeof opts.showReachRing === 'boolean') {
      this.showReachRing = opts.showReachRing;
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.mode !== 'playing') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if ((code === 'Space' || code === 'KeyW' || code === 'ArrowUp') && !this.keysHeld.has(code)) {
      this.jumpJustPressed = true;
    }
    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private updatePointerCoords(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = clientX - rect.left;
    this.mouseScreenY = clientY - rect.top;
    this.mouseInCanvas = true;
  }

  private enqueueBresenhamTiles(x0: number, y0: number, x1: number, y1: number) {
    let cx = x0;
    let cy = y0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let steps = 0;
    while (steps < 24) {
      steps++;
      const key = `${cx},${cy}`;
      const skipVisited = this.dragStroke.mode === 'place' || this.dragStroke.mode === 'plow';
      if (!skipVisited || !this.dragStroke.visited.has(key)) {
        const lastQueued = this.dragStroke.queue[this.dragStroke.queue.length - 1];
        if (!lastQueued || lastQueued.tx !== cx || lastQueued.ty !== cy) {
          this.dragStroke.queue.push({ tx: cx, ty: cy });
        }
      }
      if (cx === x1 && cy === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        cx += sx;
      }
      if (e2 < dx) {
        err += dx;
        cy += sy;
      }
    }
  }

  private resolveStrokeModeForTile(tx: number, ty: number): 'place' | 'break' | 'plow' | 'interact' {
    const activeItemId = this.getEffectiveInteractItemId();
    const def = getItemDef(activeItemId);
    if (activeItemId === ITEM_IDS.WRENCH || def?.category === 'consumable' || def?.toolKind === 'rod') {
      return 'interact';
    }
    if (inBoundsWorld(this.world, tx, ty)) {
      const isBreakTool = activeItemId === ITEM_IDS.FIST || def?.toolKind === 'pickaxe';
      if (!(this.adminWorldEdit && isBreakTool)) {
        const regCtx = buildTileRegistryContext(this.world, tx, ty, activeItemId);
        if (shouldSmartInteractOnTap(regCtx)) {
          return 'interact';
        }
      }
    }
    if (def?.toolKind === 'hoe') return 'plow';
    if (activeItemId === ITEM_IDS.FIST || def?.toolKind === 'pickaxe') return 'break';
    return 'place';
  }

  private onPointerMove = (e: PointerEvent) => {
    this.lastPointerType = e.pointerType;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    if (e.pointerType === 'mouse' || e.pointerId === this.activePointerId) {
      this.updatePointerCoords(e.clientX, e.clientY);
      if (
        this.mouseDown &&
        this.dragStroke.active &&
        this.dragStroke.mode &&
        this.dragStroke.mode !== 'interact' &&
        !this.punchStick.active &&
        this.activePointers.size <= 1
      ) {
        const { tx, ty } = this.getTargetTileFromCursor();
        if (tx !== this.dragStroke.lastTx || ty !== this.dragStroke.lastTy) {
          if (this.dragStroke.lastTx >= 0 && this.dragStroke.lastTy >= 0) {
            this.enqueueBresenhamTiles(this.dragStroke.lastTx, this.dragStroke.lastTy, tx, ty);
          } else {
            this.dragStroke.queue.push({ tx, ty });
          }
          this.dragStroke.lastTx = tx;
          this.dragStroke.lastTy = ty;
        }
      }
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.mode !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.lastPointerType = e.pointerType;
    this.activePointers.add(e.pointerId);
    if (this.activePointers.size > 1) {
      // Multi-touch (e.g. pinch or dual control): cancel drag brush safely
      this.resetDragStroke();
      this.mouseDown = false;
      return;
    }
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.activePointerId = e.pointerId;
    this.updatePointerCoords(e.clientX, e.clientY);
    if (this.selectedItemId === ITEM_IDS.WRENCH) {
      const hitPad = 6;
      const wrenchHit = this.wrenchIconTargets.find(
        (t) =>
          this.mouseScreenX >= t.x - hitPad &&
          this.mouseScreenX <= t.x + t.w + hitPad &&
          this.mouseScreenY >= t.y - hitPad &&
          this.mouseScreenY <= t.y + t.h + hitPad
      );
      if (wrenchHit) {
        soundEngine.uiClick();
        this.callbacks.onInspectPlayer?.(wrenchHit.playerId);
        this.activePointers.delete(e.pointerId);
        this.activePointerId = null;
        this.mouseDown = false;
        return;
      }
      // Also allow clicking directly on a nearby remote player character with the Wrench
      const effScale = this.getEffectiveViewScale();
      const clickWorldX = this.mouseScreenX / effScale + this.camX;
      const clickWorldY = this.mouseScreenY / effScale + this.camY;
      const lCenterX = this.body.x + PLAYER_WIDTH * 0.5;
      const lCenterY = this.body.y + PLAYER_HEIGHT * 0.5;
      const maxInspectDistSq = (TILE_SIZE * 8.5) ** 2;
      for (const rp of this.remotePlayers.values()) {
        const rpCenterX = rp.renderX + PLAYER_WIDTH * 0.5;
        const rpCenterY = rp.renderY + (PLAYER_VISUAL_TOP_OFFSET + PLAYER_HEIGHT) * 0.5;
        if ((rpCenterX - lCenterX) ** 2 + (rpCenterY - lCenterY) ** 2 > maxInspectDistSq) continue;
        if (
          clickWorldX >= rpCenterX - PLAYER_VISUAL_BODY_HALF_W - 4 &&
          clickWorldX <= rpCenterX + PLAYER_VISUAL_BODY_HALF_W + 4 &&
          clickWorldY >= rp.renderY + PLAYER_VISUAL_TOP_OFFSET - 4 &&
          clickWorldY <= rp.renderY + PLAYER_HEIGHT + 4
        ) {
          soundEngine.uiClick();
          this.callbacks.onInspectPlayer?.(rp.id);
          this.activePointers.delete(e.pointerId);
          this.activePointerId = null;
          this.mouseDown = false;
          return;
        }
      }
    }
    this.mouseDown = true;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    if (!this.punchStick.active) {
      const { tx, ty } = this.getTargetTileFromCursor();
      const strokeMode = this.resolveStrokeModeForTile(tx, ty);
      this.resetDragStroke();
      this.dragStroke.active = true;
      this.dragStroke.mode = strokeMode;
      this.dragStroke.lastTx = tx;
      this.dragStroke.lastTy = ty;
      this.dragStroke.visited.add(`${tx},${ty}`);
      this.performTileInteraction(tx, ty, strokeMode);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointerId === e.pointerId) {
      this.mouseDown = false;
      this.activePointerId = null;
      this.resetDragStroke();
      if (e.pointerType !== 'mouse') {
        this.mouseInCanvas = false;
      }
    }
  };

  public setTouchMove(dir: 'left' | 'right' | 'down', active: boolean) {
    this.touchState[dir] = active;
  }

  public setTouchJump(active: boolean) {
    if (active && !this.touchState.jumpHeld) {
      this.jumpJustPressed = true;
    }
    this.touchState.jumpHeld = active;
  }

  public setTouchPunch(active: boolean) {
    this.touchState.punchHeld = active;
    if (active) {
      this.tryInteractFacing();
    }
  }

  public setTouchPunchStick(active: boolean, dx = 0, dy = 0) {
    const mag = Math.hypot(dx, dy);
    const clampedDx = mag > 1 ? dx / mag : dx;
    const clampedDy = mag > 1 ? dy / mag : dy;
    this.punchStick = { active, dx: clampedDx, dy: clampedDy };
    this.touchState.punchHeld = active;
    if (active) {
      if (Math.abs(clampedDx) > 0.1) {
        this.body.facing = clampedDx > 0 ? 1 : -1;
        this.actionFacing = this.body.facing;
      }
      this.actionAimX = clampedDx * 60;
      this.actionAimY = clampedDy * 60;
      const { tx, ty } = this.getTargetTileFromJoystick();
      this.performTileInteraction(tx, ty);
    }
  }

  public setMode(mode: 'title' | 'playing' | 'paused') {
    this.mode = mode;
    if (mode !== 'playing') {
      this.clearInputs();
      if (mode === 'title') {
        this.localMacroEncounterActive = false;
        this.macroHoldRevealActive = false;
        this.hadMacroZoomForCurrentCast = false;
        this.fishingMacroZoomMultiplier = 1.0;
      }
    } else {
      this.snapCameraToPlayer();
    }
  }

  public setLocalIdentity(
    id: string,
    name: string,
    shirtColor = '#3f8fd9',
    equipped?: EquippedWearables,
    role: 'player' | 'admin' = 'player'
  ) {
    this.localPlayerId = id;
    this.localPlayerName = name;
    this.localShirtColor = shirtColor;
    this.localRole = role;
    if (equipped) {
      this.localEquipped = equipped;
      clampAirJumpsForEquipment(this.body, equipped.back);
    }
  }

  public setLocalEquipped(equipped: EquippedWearables) {
    this.localEquipped = equipped;
    clampAirJumpsForEquipment(this.body, equipped?.back);
  }

  public setSelectedItem(itemId: number) {
    this.selectedItemId = itemId;
  }

  public setAdminBrushItem(brushItemId: number | null) {
    this.adminBrushItemId = brushItemId;
  }

  public setAdminWorldEdit(enabled: boolean, brushItemId: number | null = null) {
    this.adminWorldEdit = enabled;
    this.adminBrushItemId = brushItemId;
  }

  public setVaultboxPlacementMode(enabled: boolean) {
    this.vaultboxPlacementMode = enabled;
  }

  public isVaultboxPlacementMode(): boolean {
    return this.vaultboxPlacementMode;
  }

  public setFishArchivePlacementMode(enabled: boolean) {
    this.fishArchivePlacementMode = enabled;
  }

  public isFishArchivePlacementMode(): boolean {
    return this.fishArchivePlacementMode;
  }

  public setMatteragenRelocateMode(src: { tx: number; ty: number } | null) {
    this.matteragenRelocateSource = src;
    if (src) {
      this.vaultboxPlacementMode = false;
      this.fishArchivePlacementMode = false;
    }
  }

  public getMatteragenRelocateSource(): { tx: number; ty: number } | null {
    return this.matteragenRelocateSource;
  }

  public openHomeworldOverview() {
    if (!this.world.worldLock || this.world.worldLock.lockItemId !== ITEM_IDS.WORLD_CORE) return;
    this.emitInspectAt(this.world.worldLock.x, this.world.worldLock.y, false, 'edit');
  }

  public applyWorldResized(newWorld: WorldState) {
    this.world = newWorld;
    this.world.areaLocks = this.world.areaLocks ?? {};
    this.world.vendingMachines = this.world.vendingMachines ?? {};
    this.world.signs = this.world.signs ?? {};
    this.world.furnaces = this.world.furnaces ?? {};
    this.world.oreCrushers = this.world.oreCrushers ?? {};
    this.world.bfgCollectors = this.world.bfgCollectors ?? {};
    this.world.seedPots = this.world.seedPots ?? {};
    this.world.matteragenEngines = this.world.matteragenEngines ?? {};
    this.world.atmMachines = this.world.atmMachines ?? {};
    this.world.vaultboxes = this.world.vaultboxes ?? {};
    this.world.displayBlocks = this.world.displayBlocks ?? {};
    this.world.guestbooks = this.world.guestbooks ?? {};
    this.world.fishArchives = this.world.fishArchives ?? {};
    this.world.doorLinks = this.world.doorLinks ?? {};
    this.world.coreTokens = this.world.coreTokens ?? 0;
    ensureFluidArrays(this.world);
    this.terrainChunks.syncWorld(this.world.name, worldWidth(this.world), worldHeight(this.world));
    this.terrainChunks.invalidateAll();
  }

  public applyHomeworldStateUpdate(patch: {
    homeworldSchemaVersion?: number;
    sizeTier?: number;
    buildWidth?: number;
    buildHeight?: number;
    fertilityLevel?: number;
    powerCapacityLevel?: number;
    reservoir?: HomeworldReservoirState | null;
    coreTokens?: number;
    worldLevel?: number;
    worldXp?: number;
    revision?: number;
  }) {
    if (typeof patch.revision === 'number' && patch.revision > (this.world.revision ?? 0)) {
      this.world.revision = patch.revision;
    }
    if (typeof patch.homeworldSchemaVersion === 'number') {
      this.world.homeworldSchemaVersion = patch.homeworldSchemaVersion;
    }
    if (typeof patch.sizeTier === 'number') this.world.sizeTier = patch.sizeTier;
    if (typeof patch.buildWidth === 'number') this.world.buildWidth = patch.buildWidth;
    if (typeof patch.buildHeight === 'number') this.world.buildHeight = patch.buildHeight;
    if (typeof patch.fertilityLevel === 'number') this.world.fertilityLevel = patch.fertilityLevel;
    if (typeof patch.powerCapacityLevel === 'number') {
      this.world.powerCapacityLevel = patch.powerCapacityLevel;
    }
    if (patch.reservoir !== undefined && patch.reservoir !== null) {
      this.world.reservoir = { ...patch.reservoir };
    }
    if (typeof patch.coreTokens === 'number') this.world.coreTokens = patch.coreTokens;
    if (typeof patch.worldLevel === 'number') this.world.worldLevel = patch.worldLevel;
    if (typeof patch.worldXp === 'number') this.world.worldXp = patch.worldXp;
  }

  public getPlayerZoomScale(): number {
    return this.playerZoomScale;
  }

  public getZoomViewIndex(): ZoomViewIndex {
    return this.zoomViewIndex;
  }

  public getZoomMultiplier(): number {
    return this.zoomMultiplier;
  }

  public getEffectiveViewScale(): number {
    return this.viewScale * this.fishingMacroZoomMultiplier;
  }

  /**
   * Instant frame-cut switch between the 5 discrete FOV zoom views (1..5),
   * anchored to View 2 (System Standard Default = 1.00x).
   */
  public setZoomViewIndex(viewIndex: ZoomViewIndex) {
    const next = clampZoomViewIndex(viewIndex);
    this.zoomViewIndex = next;
    this.zoomMultiplier = getZoomViewPreset(next).multiplier;
    this.applyEffectiveViewScale();
    this.snapCameraToPlayer();
  }

  public setZoomMultiplier(multiplier: number) {
    this.zoomMultiplier = clampZoomMultiplier(multiplier);
    this.applyEffectiveViewScale();
    this.snapCameraToPlayer();
  }

  public setPlayerZoomScale(scale: number) {
    const clamped = Math.max(
      MIN_PLAYER_ZOOM,
      Math.min(MAX_PLAYER_ZOOM, Number(scale) || DEFAULT_VIEW_SCALE)
    );
    this.playerZoomScale = Math.round(clamped * 100) / 100;
    this.applyEffectiveViewScale();
  }

  private applyEffectiveViewScale() {
    const baseScale = this.gameConfig.mechanics.viewScale || DEFAULT_VIEW_SCALE;
    this.viewScale = resolveContinuousUniversalViewScale(
      this.zoomMultiplier,
      this.cssWidth || 1280,
      this.cssHeight || 720,
      baseScale
    );
    this.playerZoomScale = this.viewScale;
  }

  public applyGameConfig(cfg: GameConfig) {
    this.gameConfig = cloneGameConfig(cfg);
    syncLiveTextureOverrides(this.gameConfig);
    this.applyEffectiveViewScale();
  }

  public setActiveBuffs(buffs: ActiveBuff[]) {
    this.activeBuffs = buffs;
  }

  private getActiveBuffBonusPct(buffType: 'move_speed' | 'break_speed' | 'luck'): number {
    const now = Date.now();
    let total = 0;
    for (const b of this.activeBuffs) {
      if (b.buffType === buffType && b.expiresAt > now) {
        total += b.bonusPct;
      }
    }
    return total;
  }

  public setFishingCast(cast: FishingCastState) {
    this.activeCasts.set(cast.playerId, cast);
    this.catchRevealAnims.delete(cast.playerId);
    if (cast.playerId === this.localPlayerId) {
      this.hadMacroZoomForCurrentCast = false;
      this.macroHoldRevealActive = false;
      this.macroAnchorWorldX = cast.bobberTx * TILE_SIZE + TILE_SIZE * 0.5;
      this.macroAnchorWorldY = cast.bobberTy * TILE_SIZE + TILE_SIZE * 0.44;
    }
  }

  public markFishingBite(playerId: string) {
    const c = this.activeCasts.get(playerId);
    if (c) c.biting = true;
  }

  public updateFishingProgress(playerId: string, progress: number, lineTension: number, bobberOffset: number, fightPattern: FishingCastState['fightPattern']) {
    const cast = this.activeCasts.get(playerId);
    if (!cast) return;
    cast.pullProgress = Math.max(0, Math.min(100, progress));
    cast.lineTension = Math.max(0, Math.min(1, lineTension));
    cast.bobberOffset = Math.max(-16, Math.min(16, bobberOffset));
    cast.fightPattern = fightPattern;
  }

  public removeFishingCast(playerId: string) {
    this.activeCasts.delete(playerId);
    if (playerId === this.localPlayerId) {
      this.localFishingPhase = 'IDLE_READY';
      this.localFishingFishRun = false;
      this.localMacroEncounterActive = false;
    }
  }

  /**
   * Plays the 3-stage catch animation (Player rod yank + water splash + parabolic fish leap)
   * and fires `onHandoff(screenX, screenY)` right as the leaping fish reaches its apex so the
   * Fish Info Catch Window can morph seamlessly out of the world sprite.
   */
  public triggerFishingCatchReveal(opts: {
    playerId: string;
    itemId: number;
    sizeTier?: FishSizeTier;
    isInstantCatch?: boolean;
    onHandoff?: (screenX: number, screenY: number) => void;
  }) {
    const isLocal = opts.playerId === this.localPlayerId;
    const existingCast = this.activeCasts.get(opts.playerId);
    const rp = !isLocal ? this.remotePlayers.get(opts.playerId) : null;
    const pX = isLocal ? this.body.x : rp ? rp.renderX : this.body.x;
    const pY = isLocal ? this.body.y : rp ? rp.renderY : this.body.y;
    const baseFacing: 1 | -1 = isLocal ? this.body.facing : rp ? rp.facing : 1;

    const bobberTx =
      existingCast?.bobberTx ??
      Math.floor((pX + PLAYER_WIDTH * 0.5 + baseFacing * TILE_SIZE * 1.4) / TILE_SIZE);
    const bobberTy =
      existingCast?.bobberTy ?? Math.floor((pY + PLAYER_HEIGHT * 0.75) / TILE_SIZE);

    const wasMacroEncounter = isLocal && !opts.isInstantCatch && this.hadMacroZoomForCurrentCast;
    this.removeFishingCast(opts.playerId);
    if (wasMacroEncounter) {
      this.macroHoldRevealActive = true;
      this.macroAnchorWorldX = bobberTx * TILE_SIZE + TILE_SIZE * 0.5;
      this.macroAnchorWorldY = bobberTy * TILE_SIZE + TILE_SIZE * 0.44;
    }

    const startWorldX = bobberTx * TILE_SIZE + TILE_SIZE * 0.5;
    const startWorldY = bobberTy * TILE_SIZE + TILE_SIZE * 0.36;
    const playerCenterX = pX + PLAYER_WIDTH * 0.5;
    const facing: 1 | -1 = startWorldX >= playerCenterX ? 1 : -1;
    if (isLocal) {
      this.body.facing = facing;
    }

    const apexWorldX = playerCenterX * 0.65 + startWorldX * 0.35;
    const apexWorldY = pY - 24;

    const tier = opts.sizeTier;
    const isLargeOrHuge = tier === 'large' || tier === 'huge';
    const isHuge = tier === 'huge';

    // Immediate water splash burst & droplets at bobber location
    this.spawnRing(startWorldX, startWorldY + 4, isHuge ? 34 : 24, '#e0f2fe', 0.38);
    this.spawnShards(
      startWorldX,
      startWorldY - 2,
      isLargeOrHuge ? 14 : 9,
      '#38bdf8',
      '#bae6fd',
      '#ffffff',
      -facing
    );
    this.spawnSparks(startWorldX, startWorldY - 6, isLargeOrHuge ? 10 : 6, '#fde047');

    if (isLocal) {
      this.shakeTrauma = Math.min(0.32, this.shakeTrauma + (isHuge ? 0.16 : isLargeOrHuge ? 0.11 : 0.06));
      soundEngine.jump(true);
    }

    this.catchRevealAnims.set(opts.playerId, {
      playerId: opts.playerId,
      itemId: opts.itemId,
      sizeTier: opts.sizeTier,
      isInstantCatch: opts.isInstantCatch,
      startWorldX,
      startWorldY,
      apexWorldX,
      apexWorldY,
      elapsedSec: 0,
      durationSec: 0.88,
      handoffAtSec: 0.56,
      handoffTriggered: !opts.onHandoff,
      facing,
      trailAccumSec: 0,
      onHandoff: opts.onHandoff,
    });
  }

  /**
   * Plays the Fish Escape swim-away animation when Line Tension reaches zero:
   * the fish breaks free at the bobber with a water burst, darts rapidly away from the player
   * through the fishing area until disappearing, and immediately triggers `onComplete()`.
   */
  public triggerFishingEscapeReveal(opts: {
    playerId: string;
    onComplete?: () => void;
  }) {
    const isLocal = opts.playerId === this.localPlayerId;
    const existingCast = this.activeCasts.get(opts.playerId);
    const rp = !isLocal ? this.remotePlayers.get(opts.playerId) : null;
    const pX = isLocal ? this.body.x : rp ? rp.renderX : this.body.x;
    const pY = isLocal ? this.body.y : rp ? rp.renderY : this.body.y;
    const baseFacing: 1 | -1 = isLocal ? this.body.facing : rp ? rp.facing : 1;

    const bobberTx =
      existingCast?.bobberTx ??
      Math.floor((pX + PLAYER_WIDTH * 0.5 + baseFacing * TILE_SIZE * 1.4) / TILE_SIZE);
    const bobberTy =
      existingCast?.bobberTy ?? Math.floor((pY + PLAYER_HEIGHT * 0.75) / TILE_SIZE);

    const wasMacroEncounter = isLocal && this.hadMacroZoomForCurrentCast;
    this.removeFishingCast(opts.playerId);
    if (wasMacroEncounter) {
      this.macroHoldRevealActive = true;
      this.macroAnchorWorldX = bobberTx * TILE_SIZE + TILE_SIZE * 0.5;
      this.macroAnchorWorldY = bobberTy * TILE_SIZE + TILE_SIZE * 0.44;
    }

    const startWorldX = bobberTx * TILE_SIZE + TILE_SIZE * 0.5;
    const startWorldY = bobberTy * TILE_SIZE + TILE_SIZE * 0.5;
    const playerCenterX = pX + PLAYER_WIDTH * 0.5;
    const escapeDir: 1 | -1 = startWorldX >= playerCenterX ? 1 : -1;

    // Immediate snap & escape splash burst
    this.spawnRing(startWorldX, startWorldY, 26, '#f87171', 0.34);
    this.spawnShards(
      startWorldX,
      startWorldY - 2,
      11,
      '#38bdf8',
      '#bae6fd',
      '#e2e8f0',
      escapeDir
    );

    if (isLocal) {
      this.shakeTrauma = Math.min(0.24, this.shakeTrauma + 0.09);
    }

    this.escapeRevealAnims.set(opts.playerId, {
      playerId: opts.playerId,
      startWorldX,
      startWorldY,
      dirX: escapeDir,
      elapsedSec: 0,
      durationSec: 0.56,
      trailAccumSec: 0,
      completed: false,
      onComplete: opts.onComplete,
    });
  }

  public hasActiveEscapeReveal(playerId: string): boolean {
    return this.escapeRevealAnims.has(playerId);
  }

  public setSelectedBaitItemId(baitItemId: number | null) {
    this.selectedBaitItemId = baitItemId && isBaitItem(baitItemId) ? baitItemId : null;
  }

  public setLocalFishingPhase(phase: FishingPhase, fishRunActive = false) {
    this.localFishingPhase = phase;
    this.localFishingFishRun = fishRunActive;
    const isMacroPhase =
      phase === 'REELING' || phase === 'DAZE_REELER' || phase === 'LAND_READY';
    if (isMacroPhase) {
      this.localMacroEncounterActive = true;
      this.hadMacroZoomForCurrentCast = true;
      const cast = this.activeCasts.get(this.localPlayerId);
      if (cast) {
        this.macroAnchorWorldX = cast.bobberTx * TILE_SIZE + TILE_SIZE * 0.5;
        this.macroAnchorWorldY = cast.bobberTy * TILE_SIZE + TILE_SIZE * 0.44;
      }
    } else {
      this.localMacroEncounterActive = false;
      if (phase === 'IDLE_READY') {
        this.activeCasts.delete(this.localPlayerId);
      }
    }
  }

  /**
   * Returns the active fishing rod itemId ONLY when a Fishing Rod is both
   * worn in `equipped.hand` AND currently selected in Slot 1 (`selectedItemId`).
   */
  private getActiveWornFishingRodId(): number | null {
    const handId = this.localEquipped?.hand;
    if (!handId || getItemDef(handId)?.toolKind !== 'rod') return null;
    if (this.selectedItemId !== handId) return null;
    return handId;
  }

  /**
   * Returns all valid surface water tiles within <= 2 blocks of the player.
   * Shown and castable ONLY while a Fishing Rod is worn and actively selected.
   */
  private getFishableSurfaceTargets(): Array<{
    tx: number;
    ty: number;
    waterDepth: number;
    effectiveDepth: number;
    canCastWithRod: boolean;
  }> {
    const rodId = this.getActiveWornFishingRodId();
    if (!rodId || this.localFishingPhase !== 'IDLE_READY') return [];
    const rodProfile = getRodProfile(rodId, this.gameConfig.fishing?.system);
    const rodMaxDepth = rodProfile?.maxDepth ?? 1;
    const anchorTx = Math.floor((this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE);
    const anchorTy = Math.floor((this.body.y + PLAYER_HEIGHT - 1) / TILE_SIZE);
    const targets: Array<{
      tx: number;
      ty: number;
      waterDepth: number;
      effectiveDepth: number;
      canCastWithRod: boolean;
    }> = [];

    for (let dy = -FISHING_CAST_MAX_RANGE_TILES; dy <= FISHING_CAST_MAX_RANGE_TILES; dy++) {
      for (let dx = -FISHING_CAST_MAX_RANGE_TILES; dx <= FISHING_CAST_MAX_RANGE_TILES; dx++) {
        const cx = anchorTx + dx;
        const cy = anchorTy + dy;
        if (!inBoundsWorld(this.world, cx, cy)) continue;
        if (!isWithinFishingCastRange(this.body, cx, cy, FISHING_CAST_MAX_RANGE_TILES)) continue;
        const scan = measureWaterColumnDepth(this.world, cx, cy);
        if (!scan.isWaterSurface || scan.fluidType !== 1 || scan.waterColumnTiles <= 0) continue;
        targets.push({
          tx: cx,
          ty: cy,
          waterDepth: scan.poolDepth,
          effectiveDepth: scan.poolDepth,
          canCastWithRod: rodMaxDepth >= scan.poolDepth,
        });
      }
    }
    return targets;
  }

  public setPlayerTyping(playerId: string, isTyping: boolean) {
    if (!playerId) return;
    if (isTyping) {
      this.typingPlayers.add(playerId);
    } else {
      this.typingPlayers.delete(playerId);
    }
  }

  public showPlayerChatBubble(playerId: string, text: string, durationMs = 5000) {
    if (!playerId) return;
    const clean = text.trim().replace(/\s+/g, ' ').slice(0, 140);
    this.typingPlayers.delete(playerId);
    if (!clean) return;
    const now = Date.now();
    this.chatBubbles.set(playerId, {
      text: clean,
      startedAt: now,
      expiresAt: now + Math.max(500, durationMs),
    });
  }

  public getPlayerCommunicationState(playerId: string): {
    isTyping: boolean;
    activeBubbleText: string | null;
  } {
    const bubble = this.chatBubbles.get(playerId);
    const now = Date.now();
    const activeBubbleText = bubble && now < bubble.expiresAt ? bubble.text : null;
    return {
      isTyping: this.typingPlayers.has(playerId),
      activeBubbleText,
    };
  }

  public applyFluidDeltas(deltas: FluidDelta[]) {
    const { fluidType, fluidLevel } = ensureFluidArrays(this.world);
    for (const d of deltas) {
      if (!inBoundsWorld(this.world, d.tx, d.ty)) continue;
      const idx = tileIndexIn(this.world, d.tx, d.ty);
      fluidType[idx] = d.fluidType;
      fluidLevel[idx] = d.fluidLevel;
    }
  }

  private seamScratchCanvas: HTMLCanvasElement | null = null;

  /**
   * Draws a tile sprite and seamlessly blends away its outer 2px border along any cardinal
   * edge shared with a matching neighbor by stamping the sprite's own interior edge strip.
   * Exposed silhouette edges keep their crisp original dark outline and bevel highlights.
   */
  private drawTileWithSeamlessEdges(
    targetCtx: CanvasRenderingContext2D,
    itemId: number,
    px: number,
    py: number,
    connectTop: boolean,
    connectRight: boolean,
    connectBottom: boolean,
    connectLeft: boolean,
    clearSeamEdges = false
  ) {
    if (!connectTop && !connectRight && !connectBottom && !connectLeft) {
      sharedTileAtlas.drawTile(targetCtx, itemId, px, py, TILE_SIZE, getTileSprite);
      return;
    }

    const src = getTileSprite(itemId);
    const sw = src.width;
    const sh = src.height;
    if (sw < 12 || sh < 12) {
      sharedTileAtlas.drawTile(targetCtx, itemId, px, py, TILE_SIZE, getTileSprite);
      return;
    }

    // When clearSeamEdges is true (e.g. transparent horizontal platforms), composite on an
    // isolated 60x60 scratch canvas so clearing the 5px seam border NEVER erases the
    // background wall already painted onto targetCtx underneath!
    let ctx = targetCtx;
    let drawX = px;
    let drawY = py;
    if (clearSeamEdges && typeof document !== 'undefined') {
      if (!this.seamScratchCanvas) {
        this.seamScratchCanvas = document.createElement('canvas');
        this.seamScratchCanvas.width = TILE_SIZE;
        this.seamScratchCanvas.height = TILE_SIZE;
      }
      const sCtx = this.seamScratchCanvas.getContext('2d');
      if (sCtx) {
        sCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
        sCtx.imageSmoothingEnabled = false;
        ctx = sCtx;
        drawX = 0;
        drawY = 0;
      }
    }

    sharedTileAtlas.drawTile(ctx, itemId, drawX, drawY, TILE_SIZE, getTileSprite);

    // Sample the clean interior strip directly adjacent to the tile's outer 2-texel border (4px on 60x60 tiles)
    const borderSrc = sw === 60 ? 4 : Math.max(3, Math.round(sw * 0.085));
    const edgePx = TILE_SIZE === 60 ? 4 : Math.max(3, Math.round(TILE_SIZE * 0.085));
    const padL = connectLeft ? 0 : edgePx;
    const padR = connectRight ? 0 : edgePx;
    const padT = connectTop ? 0 : edgePx;
    const padB = connectBottom ? 0 : edgePx;

    if (connectTop) {
      const srcX = connectLeft ? 0 : borderSrc;
      const srcW = Math.max(1, sw - (connectLeft ? 0 : borderSrc) - (connectRight ? 0 : borderSrc));
      const dstW = Math.max(1, TILE_SIZE - padL - padR);
      if (clearSeamEdges) ctx.clearRect(drawX + padL, drawY, dstW, edgePx);
      ctx.drawImage(src, srcX, borderSrc, srcW, borderSrc, drawX + padL, drawY, dstW, edgePx);
    }
    if (connectBottom) {
      const srcX = connectLeft ? 0 : borderSrc;
      const srcW = Math.max(1, sw - (connectLeft ? 0 : borderSrc) - (connectRight ? 0 : borderSrc));
      const dstW = Math.max(1, TILE_SIZE - padL - padR);
      if (clearSeamEdges) ctx.clearRect(drawX + padL, drawY + TILE_SIZE - edgePx, dstW, edgePx);
      ctx.drawImage(
        src,
        srcX,
        sh - borderSrc * 2,
        srcW,
        borderSrc,
        drawX + padL,
        drawY + TILE_SIZE - edgePx,
        dstW,
        edgePx
      );
    }
    if (connectLeft) {
      const srcY = clearSeamEdges || connectTop ? 0 : borderSrc;
      const srcH = clearSeamEdges
        ? sh
        : Math.max(1, sh - (connectTop ? 0 : borderSrc) - (connectBottom ? 0 : borderSrc));
      const dstY = clearSeamEdges ? drawY : drawY + padT;
      const dstH = clearSeamEdges ? TILE_SIZE : Math.max(1, TILE_SIZE - padT - padB);
      if (clearSeamEdges) ctx.clearRect(drawX, dstY, edgePx, dstH);
      ctx.drawImage(src, borderSrc, srcY, borderSrc, srcH, drawX, dstY, edgePx, dstH);
    }
    if (connectRight) {
      const srcY = clearSeamEdges || connectTop ? 0 : borderSrc;
      const srcH = clearSeamEdges
        ? sh
        : Math.max(1, sh - (connectTop ? 0 : borderSrc) - (connectBottom ? 0 : borderSrc));
      const dstY = clearSeamEdges ? drawY : drawY + padT;
      const dstH = clearSeamEdges ? TILE_SIZE : Math.max(1, TILE_SIZE - padT - padB);
      if (clearSeamEdges) ctx.clearRect(drawX + TILE_SIZE - edgePx, dstY, edgePx, dstH);
      ctx.drawImage(
        src,
        sw - borderSrc * 2,
        srcY,
        borderSrc,
        srcH,
        drawX + TILE_SIZE - edgePx,
        dstY,
        edgePx,
        dstH
      );
    }

    // Fill all 4 shared corners when both adjacent cardinal edges connect so a 4-tile corner intersection never leaves a gap
    if (connectTop && connectLeft) {
      if (clearSeamEdges) ctx.clearRect(drawX, drawY, edgePx, edgePx);
      ctx.drawImage(src, borderSrc, borderSrc, borderSrc, borderSrc, drawX, drawY, edgePx, edgePx);
    }
    if (connectTop && connectRight) {
      if (clearSeamEdges) ctx.clearRect(drawX + TILE_SIZE - edgePx, drawY, edgePx, edgePx);
      ctx.drawImage(
        src,
        sw - borderSrc * 2,
        borderSrc,
        borderSrc,
        borderSrc,
        drawX + TILE_SIZE - edgePx,
        drawY,
        edgePx,
        edgePx
      );
    }
    if (connectBottom && connectLeft) {
      if (clearSeamEdges) ctx.clearRect(drawX, drawY + TILE_SIZE - edgePx, edgePx, edgePx);
      ctx.drawImage(
        src,
        borderSrc,
        sh - borderSrc * 2,
        borderSrc,
        borderSrc,
        drawX,
        drawY + TILE_SIZE - edgePx,
        edgePx,
        edgePx
      );
    }
    if (connectBottom && connectRight) {
      if (clearSeamEdges) ctx.clearRect(drawX + TILE_SIZE - edgePx, drawY + TILE_SIZE - edgePx, edgePx, edgePx);
      ctx.drawImage(
        src,
        sw - borderSrc * 2,
        sh - borderSrc * 2,
        borderSrc,
        borderSrc,
        drawX + TILE_SIZE - edgePx,
        drawY + TILE_SIZE - edgePx,
        edgePx,
        edgePx
      );
    }

    if (ctx !== targetCtx && this.seamScratchCanvas) {
      targetCtx.drawImage(this.seamScratchCanvas, px, py, TILE_SIZE, TILE_SIZE);
    }
  }

  private paintTileToContext(
    targetCtx: CanvasRenderingContext2D,
    tx: number,
    ty: number,
    px: number,
    py: number
  ) {
    const w = worldWidth(this.world);
    const h = worldHeight(this.world);
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return;
    const idx = ty * w + tx;
    const bgId = this.world.bg[idx];
    const fgId = this.world.fg[idx];
    const fgDef = CATALOG[fgId];

    const aboveFg = ty > 0 ? this.world.fg[(ty - 1) * w + tx] : ITEM_IDS.AIR;
    const belowFg = ty + 1 < h ? this.world.fg[(ty + 1) * w + tx] : ITEM_IDS.BEDROCK;
    const leftFg = tx > 0 ? this.world.fg[ty * w + (tx - 1)] : ITEM_IDS.AIR;
    const rightFg = tx + 1 < w ? this.world.fg[ty * w + (tx + 1)] : ITEM_IDS.AIR;

    const aboveSolid = aboveFg !== ITEM_IDS.AIR && CATALOG[aboveFg]?.collision === 'solid';
    const belowSolid = belowFg !== ITEM_IDS.AIR && CATALOG[belowFg]?.collision === 'solid';
    const leftSolid = leftFg !== ITEM_IDS.AIR && CATALOG[leftFg]?.collision === 'solid';
    const rightSolid = rightFg !== ITEM_IDS.AIR && CATALOG[rightFg]?.collision === 'solid';

    // Always paint the full 60x60 background wall tile whenever bgId !== BG_SKY so
    // non-fully-covering decorative, interactive, or rounded foreground blocks never expose sky gaps or shrink the wall.
    if (bgId !== ITEM_IDS.BG_SKY) {
      if (bgId === ITEM_IDS.PIXOBYTE_DIGICHANGE) {
        targetCtx.save();
        targetCtx.globalAlpha = 0.74;
        sharedTileAtlas.drawTile(targetCtx, ITEM_IDS.SCIFI_BULKHEAD_BG, px, py, TILE_SIZE, getTileSprite);
        targetCtx.restore();
        targetCtx.fillStyle = 'rgba(5, 10, 22, 0.42)';
        targetCtx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      } else if (isDoorBlock(bgId) || bgId === ITEM_IDS.STONE_FURNACE) {
        targetCtx.save();
        targetCtx.globalAlpha = 0.74;
        sharedTileAtlas.drawTile(targetCtx, ITEM_IDS.GP_ROCK_BACKGROUND, px, py, TILE_SIZE, getTileSprite);
        targetCtx.restore();
        targetCtx.fillStyle = 'rgba(5, 10, 22, 0.42)';
        targetCtx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        // Interactive door / furnace renders crisp & full opacity in front of recessed backing
        sharedTileAtlas.drawTile(targetCtx, bgId, px, py, TILE_SIZE, getTileSprite);
      } else if (bgId === ITEM_IDS.VAULTBOX || bgId === ITEM_IDS.FISH_ARCHIVE) {
        sharedTileAtlas.drawTile(targetCtx, bgId, px, py, TILE_SIZE, getTileSprite);
        targetCtx.fillStyle = 'rgba(7, 13, 22, 0.12)';
        targetCtx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      } else if (bgId === ITEM_IDS.GUESTBOOK) {
        sharedTileAtlas.drawTile(targetCtx, ITEM_IDS.GUESTBOOK, px, py, TILE_SIZE, getTileSprite);
      } else if (bgId === ITEM_IDS.MANNEQUIN) {
        // Rendered in live entity/block pass as a full-scale static grey Player Statue on a pedestal
      } else if (isRecessedBackgroundWall(bgId)) {
        // Non-interactive background walls: universal recessed opacity + seamless neighbor joining
        const bgGroup = getTileJoinGroup(bgId, 'bg');
        const aboveBg = ty > 0 ? this.world.bg[(ty - 1) * w + tx] : ITEM_IDS.BG_SKY;
        const belowBg = ty + 1 < h ? this.world.bg[(ty + 1) * w + tx] : ITEM_IDS.BG_SKY;
        const leftBg = tx > 0 ? this.world.bg[ty * w + (tx - 1)] : ITEM_IDS.BG_SKY;
        const rightBg = tx + 1 < w ? this.world.bg[ty * w + (tx + 1)] : ITEM_IDS.BG_SKY;

        targetCtx.save();
        targetCtx.globalAlpha = 0.74;
        if (bgGroup) {
          this.drawTileWithSeamlessEdges(
            targetCtx,
            bgId,
            px,
            py,
            getTileJoinGroup(aboveBg, 'bg') === bgGroup,
            getTileJoinGroup(rightBg, 'bg') === bgGroup,
            getTileJoinGroup(belowBg, 'bg') === bgGroup,
            getTileJoinGroup(leftBg, 'bg') === bgGroup
          );
        } else {
          sharedTileAtlas.drawTile(targetCtx, bgId, px, py, TILE_SIZE, getTileSprite);
        }
        targetCtx.restore();

        // Consistent cool atmospheric depth veil + directional cast shadows from solid foreground blocks
        targetCtx.fillStyle = 'rgba(5, 10, 22, 0.42)';
        targetCtx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        if (aboveSolid) {
          targetCtx.fillStyle = 'rgba(4, 8, 18, 0.44)';
          targetCtx.fillRect(px, py, TILE_SIZE, 8);
        }
        if (leftSolid) {
          targetCtx.fillStyle = 'rgba(4, 8, 18, 0.28)';
          targetCtx.fillRect(px, py, 5, TILE_SIZE);
        }
        if (rightSolid) {
          targetCtx.fillStyle = 'rgba(4, 8, 18, 0.22)';
          targetCtx.fillRect(px + TILE_SIZE - 4, py, 4, TILE_SIZE);
        }
      } else {
        sharedTileAtlas.drawTile(targetCtx, bgId, px, py, TILE_SIZE, getTileSprite);
        targetCtx.fillStyle = 'rgba(5, 10, 22, 0.34)';
        targetCtx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }
    }

    if (
      fgId !== ITEM_IDS.AIR &&
      fgId !== ITEM_IDS.WATER_SOURCE &&
      fgId !== ITEM_IDS.OCEAN_WATER &&
      fgId !== ITEM_IDS.DARKDEPTH_WATER &&
      fgId !== ITEM_IDS.ACID_SOURCE &&
      fgId !== ITEM_IDS.ENTRANCE_PORTAL &&
      fgId !== ITEM_IDS.LANDLORD_NPC &&
      fgId !== ITEM_IDS.GREENS_VENDOR_NPC &&
      fgId !== ITEM_IDS.RIFT_TERMINAL_NPC &&
      fgId !== ITEM_IDS.MANNEQUIN &&
      !isEnhancedGeneratorItem(fgId)
    ) {
      const fgGroup = getTileJoinGroup(fgId, 'fg');
      const fgJoinMode = getTileJoinMode(fgId, 'fg');
      if (fgGroup && fgJoinMode !== 'none') {
        const isHorizontalOnly = fgJoinMode === 'horizontal';
        const joinTop = isHorizontalOnly ? false : getTileJoinGroup(aboveFg, 'fg') === fgGroup;
        const joinRight = getTileJoinGroup(rightFg, 'fg') === fgGroup;
        const joinBottom = isHorizontalOnly ? false : getTileJoinGroup(belowFg, 'fg') === fgGroup;
        const joinLeft = getTileJoinGroup(leftFg, 'fg') === fgGroup;
        this.drawTileWithSeamlessEdges(
          targetCtx,
          fgId,
          px,
          py,
          joinTop,
          joinRight,
          joinBottom,
          joinLeft,
          Boolean(fgDef?.transparent)
        );
      } else {
        sharedTileAtlas.drawTile(targetCtx, fgId, px, py, TILE_SIZE, getTileSprite);
      }

      if (fgDef?.collision === 'solid' && !fgDef.transparent) {
        if (!aboveSolid) {
          targetCtx.fillStyle = 'rgba(255, 250, 224, 0.16)';
          targetCtx.fillRect(px, py, TILE_SIZE, 3);
        }
        if (!belowSolid) {
          targetCtx.fillStyle = 'rgba(6, 11, 18, 0.28)';
          targetCtx.fillRect(px, py + TILE_SIZE - 4, TILE_SIZE, 4);
        }
      }
    }
  }

  private paintLayerTile(tx: number, ty: number) {
    this.terrainChunks.markTileDirty(tx, ty);
  }

  public updateWorldXp(
    worldXp: number,
    worldLevel: number,
    coreTokens?: number,
    hasVaultboxExpansion?: boolean,
    hasFishArchiveExpansion?: boolean
  ) {
    const prevLevel = this.world.worldLevel ?? 1;
    const prevTokens = this.world.coreTokens ?? 0;
    this.world.worldXp = worldXp;
    this.world.worldLevel = worldLevel;
    if (typeof hasVaultboxExpansion === 'boolean') {
      this.world.hasVaultboxExpansion = hasVaultboxExpansion;
    }
    if (typeof hasFishArchiveExpansion === 'boolean') {
      this.world.hasFishArchiveExpansion = hasFishArchiveExpansion;
    }
    if (typeof coreTokens === 'number') {
      this.world.coreTokens = coreTokens;
      if (coreTokens > prevTokens) {
        const px = this.body.x + PLAYER_WIDTH * 0.5;
        const py = this.body.y - 18;
        this.spawnRing(px, py, 38, '#38bdf8', 0.45);
        this.spawnSparks(px, py, 14, '#38bdf8');
        this.queuePlayerAnnouncement('+1 CORE TOKEN!', 'info');
      }
    }
    if (worldLevel > prevLevel) {
      const px = this.body.x + PLAYER_WIDTH * 0.5;
      const py = this.body.y - 12;
      this.spawnRing(px, py, 44, '#fde047', 0.55);
      this.spawnSparks(px, py, 16, '#fde047');
      this.queuePlayerAnnouncement(`WORLD LEVEL ${worldLevel}!`, 'gold');
    }
  }

  public setWorldSceneryTheme(theme: WorldSceneryTheme) {
    this.world.sceneryTheme = theme;
    const px = this.body.x + PLAYER_WIDTH * 0.5;
    const py = this.body.y + PLAYER_HEIGHT * 0.35;
    const ringColor =
      theme === 'deep_space_station'
        ? '#67e8f9'
        : theme === 'apocalyptic_asteroid_rain'
          ? '#f97316'
          : theme === 'event_horizon'
            ? '#c084fc'
            : theme === 'abyssal_bioluminescent_trench'
              ? '#d946ef'
              : theme === 'cyber_synth_grid'
                ? '#e11d48'
                : theme === 'celestial_divinium_sanctuary'
                  ? '#f472b6'
                  : '#38bdf8';
    this.spawnRing(px, py, 56, ringColor, 0.55);
    this.spawnSparks(px, py, 18, ringColor);
  }

  public teleportLocalPlayer(tx: number, ty: number) {
    this.lastTeleportAt = performance.now();
    this.mouseDown = false;
    this.punchTimer = 0.25;
    const nextBody = createPlayerBody(tx, ty);
    this.body.x = nextBody.x;
    this.body.y = nextBody.y;
    this.body.vx = 0;
    this.body.vy = 0;
    this.body.grounded = true;
    const px = this.body.x + PLAYER_WIDTH * 0.5;
    const py = this.body.y + PLAYER_HEIGHT * 0.5;
    this.spawnRing(px, py, 36, '#38bdf8', 0.35);
    this.spawnSparks(px, py, 12, '#7dd3fc');
    this.snapCameraToPlayer();
    this.callbacks.onMoveSync?.({
      x: this.body.x,
      y: this.body.y,
      vx: 0,
      vy: 0,
      facing: this.body.facing,
      grounded: true,
      punching: false,
      placing: false,
    });
  }

  public respawnToEntryGate() {
    const spawnX = this.world?.spawnX ?? 12;
    const spawnY = this.world?.spawnY ?? 20;
    this.teleportLocalPlayer(spawnX, spawnY);
    this.lastCoordTx = spawnX;
    this.lastCoordTy = spawnY;
    this.callbacks.onCoordsChange?.(spawnX, spawnY);
    soundEngine.uiClick();
  }

  private rebuildWorldLayer() {
    this.terrainChunks.invalidateAll();
  }

  public getWorldState(): WorldState {
    return this.world;
  }

  public getWorldRevision(): number {
    return this.world.revision ?? 0;
  }

  public getLocalPose() {
    return {
      x: this.body.x,
      y: this.body.y,
      vx: this.body.vx,
      vy: this.body.vy,
      facing: this.body.facing,
      grounded: this.body.grounded,
    };
  }

  public reconcileServerPose(pose: ResumePosition) {
    if (performance.now() - this.lastTeleportAt < 850) return;
    const dx = Math.abs(this.body.x - pose.x);
    const dy = Math.abs(this.body.y - pose.y);
    if (dx > 192 || dy > 192) {
      this.body.x = pose.x;
      this.body.y = pose.y;
      this.body.vx = pose.vx;
      this.body.vy = pose.vy;
      this.body.facing = pose.facing;
      this.body.grounded = pose.grounded;
    }
  }

  public syncPresenceAndDrops(players: RemotePlayerState[], drops: WorldDrop[]) {
    const seenIds = new Set<string>();
    for (const p of players) {
      if (p.id === this.localPlayerId) continue;
      seenIds.add(p.id);
      this.updateRemotePlayer(p);
    }
    for (const existingId of Array.from(this.remotePlayers.keys())) {
      if (!seenIds.has(existingId)) {
        this.remotePlayers.delete(existingId);
        this.activeCasts.delete(existingId);
        this.typingPlayers.delete(existingId);
        this.chatBubbles.delete(existingId);
      }
    }

    const seenDropIds = new Set<string>();
    for (const d of drops) {
      seenDropIds.add(d.id);
      this.drops.set(d.id, d);
    }
    for (const existingDropId of Array.from(this.drops.keys())) {
      if (!seenDropIds.has(existingDropId)) {
        this.drops.delete(existingDropId);
        this.pickupAttempted.delete(existingDropId);
        this.pickupRetryAt.delete(existingDropId);
      }
    }
  }

  public loadWorld(
    world: WorldState,
    players: RemotePlayerState[],
    drops: WorldDrop[],
    options?: { preserveLocalPose?: boolean }
  ) {
    const isSameWorldReconnect =
      Boolean(options?.preserveLocalPose) &&
      this.mode !== 'title' &&
      this.world?.name === world.name;
    const prevBody = isSameWorldReconnect ? { ...this.body } : null;

    this.world = world;
    this.world.areaLocks = this.world.areaLocks ?? {};
    this.world.vendingMachines = this.world.vendingMachines ?? {};
    this.world.signs = this.world.signs ?? {};
    this.world.furnaces = this.world.furnaces ?? {};
    this.world.oreCrushers = this.world.oreCrushers ?? {};
    this.world.bfgCollectors = this.world.bfgCollectors ?? {};
    this.world.seedPots = this.world.seedPots ?? {};
    this.world.matteragenEngines = this.world.matteragenEngines ?? {};
    this.world.atmMachines = this.world.atmMachines ?? {};
    this.world.vaultboxes = this.world.vaultboxes ?? {};
    this.world.displayBlocks = this.world.displayBlocks ?? {};
    this.world.guestbooks = this.world.guestbooks ?? {};
    this.world.fishArchives = this.world.fishArchives ?? {};
    this.world.doorLinks = this.world.doorLinks ?? {};
    this.world.coreTokens = this.world.coreTokens ?? 0;
    this.tileAnims.clear();
    this.popups = [];
    ensureFluidArrays(this.world);

    this.terrainChunks.syncWorld(this.world.name, worldWidth(this.world), worldHeight(this.world));
    this.terrainChunks.invalidateAll();
    this.lastSentMoveSig = '';

    const serverSelf = players.find((p) => p.id === this.localPlayerId);
    if (prevBody) {
      this.body = prevBody;
    } else if (serverSelf && options?.preserveLocalPose) {
      this.body = {
        ...createPlayerBody(world.spawnX, world.spawnY),
        x: serverSelf.x,
        y: serverSelf.y,
        vx: serverSelf.vx,
        vy: serverSelf.vy,
        facing: serverSelf.facing,
        grounded: serverSelf.grounded,
      };
    } else {
      this.body = createPlayerBody(world.spawnX, world.spawnY);
    }

    this.remotePlayers.clear();
    for (const p of players) {
      if (p.id !== this.localPlayerId) {
        this.remotePlayers.set(p.id, { ...p, renderX: p.x, renderY: p.y });
      }
    }
    this.drops.clear();
    for (const d of drops) {
      this.drops.set(d.id, d);
    }
    this.cracks.clear();
    this.pickupAttempted.clear();
    this.pickupRetryAt.clear();
    this.activeCasts.clear();
    this.localMacroEncounterActive = false;
    this.macroHoldRevealActive = false;
    this.hadMacroZoomForCurrentCast = false;
    this.fishingMacroZoomMultiplier = 1.0;
    if (!isSameWorldReconnect) {
      this.typingPlayers.clear();
      this.chatBubbles.clear();
      this.vaultboxPlacementMode = false;
      this.fishArchivePlacementMode = false;
      this.matteragenRelocateSource = null;
      const hasPortal = Boolean(
        getEntrancePortalAt(this.world, this.world.spawnX, this.world.spawnY)
      );
      this.portalTransition = hasPortal
        ? { kind: 'enter', progress: 0, duration: 0.72, startX: this.body.x }
        : null;
    }
    if (!prevBody) {
      this.snapCameraToPlayer();
    }
  }

  /**
   * Synchronously warms generator sprites, forces an immediate render pass to bake visible
   * terrain chunks into the offscreen chunk atlas, and invokes `onPainted` after 2 browser
   * animation frames so the world canvas is guaranteed painted behind the closed shutters.
   */
  public primeVisibleWorldFrame(onPainted?: () => void): () => void {
    this.clearInputs();
    preloadEnhancedGeneratorSprites();
    try {
      this.render(performance.now());
    } catch {
      // Ignore render errors in headless test environments without 2D canvas support.
    }

    if (!onPainted) {
      return () => {};
    }

    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      onPainted();
      return () => {};
    }

    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      if (cancelled) return;
      try {
        this.render(performance.now());
      } catch {
        // ignore
      }
      raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        onPainted();
      });
    });

    return () => {
      cancelled = true;
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }

  public addRemotePlayer(p: RemotePlayerState) {
    if (p.id === this.localPlayerId) return;
    this.remotePlayers.set(p.id, { ...p, renderX: p.x, renderY: p.y });
  }

  public removeRemotePlayer(playerId: string) {
    this.remotePlayers.delete(playerId);
    this.activeCasts.delete(playerId);
    this.typingPlayers.delete(playerId);
    this.chatBubbles.delete(playerId);
  }

  public updateRemotePlayer(p: RemotePlayerState) {
    if (p.id === this.localPlayerId) return;
    const existing = this.remotePlayers.get(p.id);
    if (existing) {
      existing.x = p.x;
      existing.y = p.y;
      existing.vx = p.vx;
      existing.vy = p.vy;
      existing.facing = p.facing;
      existing.grounded = p.grounded;
      existing.punching = p.punching;
      existing.placing = p.placing;
      existing.level = p.level;
      existing.equipped = p.equipped;
      existing.role = p.role;
    } else {
      this.remotePlayers.set(p.id, { ...p, renderX: p.x, renderY: p.y });
    }
  }

  public applyTileDamaged(tx: number, ty: number, hits: number, maxHits: number) {
    const key = `${tx},${ty}`;
    this.cracks.set(key, { hits, maxHits, expiresAt: performance.now() + 4000 });
    const idx = tileIndexIn(this.world, tx, ty);
    const fgId = this.world.fg[idx];
    const plant = this.world.plants[key];
    const bgId = this.world.bg[idx];
    const targetId = fgId !== ITEM_IDS.AIR ? fgId : plant ? plant.seedId : bgId;
    const def =
      getEffectiveItemDef(fgId, this.gameConfig) ??
      (plant ? getEffectiveItemDef(plant.seedId, this.gameConfig) : undefined) ??
      getEffectiveItemDef(bgId, this.gameConfig);
    soundEngine.hitBlock(targetId, this.selectedItemId, hits / Math.max(1, maxHits));

    const cxWorld = tx * TILE_SIZE + TILE_SIZE * 0.5;
    const cyWorld = ty * TILE_SIZE + TILE_SIZE * 0.5;
    const pCx = this.body.x + PLAYER_WIDTH * 0.5;
    const pCy = this.body.y + PLAYER_HEIGHT * 0.5;
    const dirX = cxWorld >= pCx ? 1 : -1;
    const dirY = cyWorld >= pCy ? 1 : -1;

    this.tileAnims.set(key, {
      kind: 'hit',
      startedAt: performance.now(),
      durationMs: 165,
      dirX,
      dirY,
      itemId: targetId,
    });

    const primary = def?.colorPrimary ?? '#a88462';
    const secondary = def?.colorSecondary ?? primary;
    const accent = def?.colorAccent ?? '#ffffff';
    const toolProfile = getWornHandToolSlashVfxProfile(
      this.selectedItemId,
      this.localEquipped?.hand
    );

    this.spawnShards(cxWorld, cyWorld, 7, primary, secondary, accent, dirX);
    this.spawnSparks(cxWorld, cyWorld, 4, toolProfile.sparkColor);
    this.spawnSparks(cxWorld, cyWorld, 3, toolProfile.secondarySparkColor);
    if (hits >= Math.ceil(maxHits * 0.5)) {
      this.spawnRing(cxWorld, cyWorld, 20, toolProfile.ringColor, 0.22);
    }
    this.shakeTrauma = Math.min(0.32, this.shakeTrauma + 0.06);
  }

  public applyTileUpdated(
    tx: number,
    ty: number,
    fg: number,
    bg: number,
    plant: PlantedTree | null,
    worldLock?: WorldLockRecord | null,
    areaLock?: AreaLockRecord | null,
    shareLock?: ShareLockRecord | null,
    vendingMachine?: VendingMachineRecord | null,
    signText?: string | null,
    fluidType?: number,
    fluidLevel?: number,
    furnace?: FurnaceRecord | null,
    bfgCollector?: BfgCollectorRecord | null,
    seedPot?: SeedPotRecord | null,
    matteragenEngine?: MatteragenRecord | null,
    atmMachine?: AtmMachineRecord | null,
    vaultbox?: VaultboxRecord | null,
    doorLink?: DoorLinkRecord | null,
    revision?: number,
    displayBlock?: DisplayBlockRecord | null,
    guestbook?: GuestbookRecord | null,
    fishArchive?: FishArchiveRecord | null,
    oreCrusher?: OreCrusherRecord | null,
    mannequin?: MannequinRecord | null
  ) {
    if (typeof revision === 'number' && revision > (this.world.revision ?? 0)) {
      this.world.revision = revision;
    }
    const idx = tileIndexIn(this.world, tx, ty);
    const key = `${tx},${ty}`;
    const prevFg = this.world.fg[idx];
    const prevBg = this.world.bg[idx];
    const prevPlant = this.world.plants[key];
    const prevEng = this.world.matteragenEngines?.[key];
    const prevAtm = this.world.atmMachines?.[key];

    this.world.fg[idx] = fg;
    this.world.bg[idx] = bg;

    ensureFluidArrays(this.world);
    if (fluidType !== undefined) this.world.fluidType![idx] = fluidType;
    if (fluidLevel !== undefined) this.world.fluidLevel![idx] = fluidLevel;

    if (plant) {
      this.world.plants[key] = plant;
    } else {
      delete this.world.plants[key];
    }
    if (worldLock !== undefined) {
      this.world.worldLock = worldLock;
    }
    this.world.areaLocks = this.world.areaLocks ?? {};
    if (areaLock !== undefined) {
      if (areaLock) this.world.areaLocks[key] = areaLock;
      else delete this.world.areaLocks[key];
    }
    this.world.shareLocks = this.world.shareLocks ?? {};
    if (shareLock !== undefined) {
      if (shareLock) this.world.shareLocks[key] = shareLock;
      else delete this.world.shareLocks[key];
    }
    this.world.vendingMachines = this.world.vendingMachines ?? {};
    if (vendingMachine !== undefined) {
      if (vendingMachine) this.world.vendingMachines[key] = vendingMachine;
      else delete this.world.vendingMachines[key];
    }
    this.world.furnaces = this.world.furnaces ?? {};
    if (furnace !== undefined) {
      if (furnace) this.world.furnaces[key] = furnace;
      else delete this.world.furnaces[key];
    }
    this.world.oreCrushers = this.world.oreCrushers ?? {};
    if (oreCrusher !== undefined) {
      if (oreCrusher) this.world.oreCrushers[key] = oreCrusher;
      else delete this.world.oreCrushers[key];
    }
    this.world.bfgCollectors = this.world.bfgCollectors ?? {};
    if (bfgCollector !== undefined) {
      if (bfgCollector) this.world.bfgCollectors[key] = bfgCollector;
      else delete this.world.bfgCollectors[key];
    }
    this.world.seedPots = this.world.seedPots ?? {};
    if (seedPot !== undefined) {
      if (seedPot) this.world.seedPots[key] = seedPot;
      else delete this.world.seedPots[key];
    }
    this.world.matteragenEngines = this.world.matteragenEngines ?? {};
    if (matteragenEngine !== undefined) {
      if (matteragenEngine) this.world.matteragenEngines[key] = matteragenEngine;
      else delete this.world.matteragenEngines[key];
    }
    this.world.atmMachines = this.world.atmMachines ?? {};
    if (atmMachine !== undefined) {
      if (atmMachine) this.world.atmMachines[key] = atmMachine;
      else delete this.world.atmMachines[key];
    }
    this.world.vaultboxes = this.world.vaultboxes ?? {};
    if (vaultbox !== undefined) {
      if (vaultbox) this.world.vaultboxes[key] = vaultbox;
      else delete this.world.vaultboxes[key];
    }
    this.world.displayBlocks = this.world.displayBlocks ?? {};
    if (displayBlock !== undefined) {
      if (displayBlock) this.world.displayBlocks[key] = displayBlock;
      else delete this.world.displayBlocks[key];
    }
    this.world.guestbooks = this.world.guestbooks ?? {};
    if (guestbook !== undefined) {
      if (guestbook) this.world.guestbooks[key] = guestbook;
      else delete this.world.guestbooks[key];
    }
    this.world.fishArchives = this.world.fishArchives ?? {};
    if (fishArchive !== undefined) {
      if (fishArchive) this.world.fishArchives[key] = fishArchive;
      else delete this.world.fishArchives[key];
    }
    this.world.mannequinBlocks = this.world.mannequinBlocks ?? {};
    if (mannequin !== undefined) {
      if (mannequin) this.world.mannequinBlocks[key] = mannequin;
      else delete this.world.mannequinBlocks[key];
    }
    this.world.signs = this.world.signs ?? {};
    if (signText !== undefined) {
      if (signText) this.world.signs[key] = signText;
      else delete this.world.signs[key];
    }
    this.world.doorLinks = this.world.doorLinks ?? {};
    if (doorLink !== undefined) {
      if (doorLink) this.world.doorLinks[key] = doorLink;
      else delete this.world.doorLinks[key];
    }

    this.paintLayerTile(tx, ty);
    this.paintLayerTile(tx, ty - 1);
    this.paintLayerTile(tx, ty + 1);
    this.cracks.delete(key);

    const cxWorld = tx * TILE_SIZE + TILE_SIZE * 0.5;
    const cyWorld = ty * TILE_SIZE + TILE_SIZE * 0.5;

    if (prevAtm?.isReady && atmMachine && !atmMachine.isReady) {
      // ATM Payout collected! Gem balance change is announced via the smooth HUD Gem ticker.
      this.spawnSparks(cxWorld, cyWorld, 18, '#fde047');
      this.spawnRing(cxWorld, cyWorld, 36, '#38e8d8', 0.34);
      this.tileAnims.set(key, {
        kind: 'hit',
        startedAt: performance.now(),
        durationMs: 180,
        dirX: 0,
        dirY: -1,
        itemId: ITEM_IDS.ATM_MACHINE,
      });
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.18);
      soundEngine.gem();
    } else if (prevEng?.isReady && matteragenEngine && !matteragenEngine.isReady) {
      // Matteragen Yield collected!
      this.spawnSparks(cxWorld, cyWorld, 16, '#34d399');
      this.spawnRing(cxWorld, cyWorld, 34, '#34d399', 0.32);
      this.queuePlayerAnnouncement('SYNTH COLLECTED!', 'emerald');
      this.tileAnims.set(key, {
        kind: 'hit',
        startedAt: performance.now(),
        durationMs: 180,
        dirX: 0,
        dirY: -1,
        itemId: matteragenEngine.typeId,
      });
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.16);
      soundEngine.unlock();
    } else if (prevFg !== ITEM_IDS.AIR && fg === ITEM_IDS.AIR) {
      const def = getItemDef(prevFg);
      this.spawnShards(
        cxWorld,
        cyWorld,
        16,
        def?.colorPrimary ?? '#9c6e49',
        def?.colorSecondary ?? '#6b4222',
        def?.colorAccent ?? '#ffffff',
        0
      );
      const toolProfile = getWornHandToolSlashVfxProfile(
        this.selectedItemId,
        this.localEquipped?.hand
      );
      this.spawnSparks(cxWorld, cyWorld, 5, toolProfile.sparkColor);
      this.spawnSparks(cxWorld, cyWorld, 4, def?.colorAccent ?? toolProfile.secondarySparkColor);
      this.spawnDust(cxWorld, cyWorld, 6, def?.colorPrimary ?? '#9c6e49');
      this.spawnRing(cxWorld, cyWorld, 30, toolProfile.ringColor, 0.28);
      this.tileAnims.delete(key);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.26);
      this.hitstopTimer = 0.028;
      soundEngine.breakBlock(prevFg);
    } else if (prevPlant && !plant) {
      const seedDef = getItemDef(prevPlant.seedId);
      this.spawnShards(
        cxWorld,
        cyWorld,
        14,
        seedDef?.colorPrimary ?? '#5fc95a',
        seedDef?.colorSecondary ?? '#2d7a36',
        seedDef?.colorAccent ?? '#e8ffad',
        0
      );
      this.spawnSparks(cxWorld, cyWorld, 10, seedDef?.colorAccent ?? '#e8ffad');
      this.spawnRing(cxWorld, cyWorld, 28, '#82e068', 0.26);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.18);
      soundEngine.breakBlock(prevPlant.seedId);
    } else if (prevBg !== ITEM_IDS.BG_SKY && bg === ITEM_IDS.BG_SKY) {
      const bgDef = getItemDef(prevBg);
      this.spawnShards(
        cxWorld,
        cyWorld,
        12,
        bgDef?.colorPrimary ?? '#7c6b5e',
        bgDef?.colorSecondary ?? '#52443b',
        bgDef?.colorAccent ?? '#c7b8ac',
        0
      );
      this.spawnDust(cxWorld, cyWorld, 5, bgDef?.colorPrimary ?? '#7c6b5e');
      this.spawnRing(cxWorld, cyWorld, 24, bgDef?.colorAccent ?? '#c7b8ac', 0.24);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.18);
      soundEngine.breakBlock(prevBg);
    } else if ((prevFg === ITEM_IDS.AIR && fg !== ITEM_IDS.AIR) || (!prevPlant && plant) || (prevBg === ITEM_IDS.BG_SKY && bg !== ITEM_IDS.BG_SKY)) {
      const placedId = fg !== ITEM_IDS.AIR ? fg : plant ? plant.seedId : bg;
      const def = getItemDef(placedId);
      this.tileAnims.set(key, {
        kind: 'place',
        startedAt: performance.now(),
        durationMs: 210,
        dirX: 0,
        dirY: 1,
        itemId: placedId,
      });
      this.spawnDust(cxWorld, ty * TILE_SIZE + TILE_SIZE - 4, 6, def?.colorAccent ?? '#e2f0d9');
      this.spawnSparks(cxWorld, cyWorld, 6, def?.colorAccent ?? '#ffffff');
      this.spawnRing(cxWorld, cyWorld, 22, def?.colorAccent ?? '#ffffff', 0.22);
    } else if (fg !== ITEM_IDS.AIR) {
      const def = getItemDef(fg);
      this.spawnSparks(cxWorld, cyWorld, 5, def?.colorAccent ?? '#ffffff');
    }
  }

  public addDrop(drop: WorldDrop) {
    const prev = this.drops.get(drop.id);
    if (prev && drop.qty < prev.qty) {
      soundEngine.pickup();
      this.spawnSparks(drop.x, drop.y, 4, '#a8fff7');
    }
    this.drops.set(drop.id, drop);
    this.pickupAttempted.delete(drop.id);
    this.pickupRetryAt.delete(drop.id);

    // Instantaneous per-drop collection if the drop spawns directly on top of the local player
    if (this.mode === 'playing') {
      const wallNow = Date.now();
      const lockedBySelf =
        drop.droppedByPlayerId &&
        drop.droppedByPlayerId === this.localPlayerId &&
        drop.pickupUnlockAt &&
        wallNow < drop.pickupUnlockAt;
      if (!lockedBySelf && isPlayerTouchingDrop(this.body, drop)) {
        this.pickupRetryAt.set(drop.id, performance.now() + 120);
        const rx = Math.round(this.body.x * 10) / 10;
        const ry = Math.round(this.body.y * 10) / 10;
        this.callbacks.onPickupDrop?.(drop.id, rx, ry);
      }
    }
  }

  public removeDrop(dropId: string) {
    const prev = this.drops.get(dropId);
    if (prev && this.pickupRetryAt.has(dropId)) {
      if (prev.isGem) {
        soundEngine.gem();
        this.spawnSparks(prev.x, prev.y, 7, '#fde047');
      } else {
        soundEngine.pickup();
        this.spawnSparks(prev.x, prev.y, 4, '#a8fff7');
      }
    }
    this.drops.delete(dropId);
    this.pickupAttempted.delete(dropId);
    this.pickupRetryAt.delete(dropId);
  }

  private getTargetTileFromCursor(): { tx: number; ty: number } {
    if (!this.mouseInCanvas) {
      return this.getTargetTileFacing();
    }
    const effScale = this.getEffectiveViewScale();
    const worldX = this.mouseScreenX / effScale + this.camX;
    const worldY = this.mouseScreenY / effScale + this.camY;
    return {
      tx: Math.floor(worldX / TILE_SIZE),
      ty: Math.floor(worldY / TILE_SIZE),
    };
  }

  private getTargetTileFacing(): { tx: number; ty: number } {
    const pcx = Math.floor((this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE);
    const pcy = Math.floor((this.body.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE);
    return {
      tx: Math.max(0, Math.min(worldWidth(this.world) - 1, pcx + this.body.facing)),
      ty: Math.max(0, Math.min(worldHeight(this.world) - 1, pcy)),
    };
  }

  private getTargetTileFromJoystick(): { tx: number; ty: number } {
    const mag = Math.hypot(this.punchStick.dx, this.punchStick.dy);
    if (mag < 0.18) {
      return this.getTargetTileFacing();
    }
    const dirX = this.punchStick.dx / mag;
    const dirY = this.punchStick.dy / mag;
    const pcx = (this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE;
    const pcy = (this.body.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE;
    const ptx = Math.floor(pcx);
    const pty = Math.floor(pcy);
    const playerCtx = {
      id: this.localPlayerId,
      x: this.body.x,
      y: this.body.y,
      adminWorldEdit: this.adminWorldEdit,
    };
    const reach = this.adminWorldEdit
      ? Math.max(12, this.gameConfig.mechanics.reachTiles)
      : this.gameConfig.mechanics.reachTiles;
    const w = worldWidth(this.world);
    const h = worldHeight(this.world);
    const activeItemId = this.getEffectiveInteractItemId();
    const selectedDef = getItemDef(activeItemId);
    const isBreakTool = activeItemId === ITEM_IDS.FIST || selectedDef?.toolKind === 'pickaxe';
    const strongVertical = Math.abs(dirY) > 0.78;

    const rayTiles: Array<{ tx: number; ty: number }> = [];
    let prevKey = '';
    for (let d = 0.55; d <= reach; d += 0.16) {
      const tx = Math.max(0, Math.min(w - 1, Math.floor(pcx + dirX * d)));
      const ty = Math.max(0, Math.min(h - 1, Math.floor(pcy + dirY * d)));
      const key = `${tx},${ty}`;
      if (key === prevKey) continue;
      prevKey = key;
      rayTiles.push({ tx, ty });
    }

    const inFrontTiles = rayTiles.filter(({ tx, ty }) => tx !== ptx || ty !== pty || strongVertical);
    const firstFrontTile = inFrontTiles[0] ?? this.getTargetTileFacing();

    if (isBreakTool) {
      // Pass 1: Prefer foreground blocks, plants, or interactables in front along the joystick ray
      for (const { tx, ty } of inFrontTiles) {
        const regCtx = buildTileRegistryContext(this.world, tx, ty, activeItemId);
        const hasPlant = Boolean(this.world.plants[regCtx.key]);
        if (
          regCtx.fgId !== ITEM_IDS.AIR ||
          regCtx.bgId === ITEM_IDS.STONE_FURNACE ||
          hasPlant ||
          regCtx.stand ||
          regCtx.riftTerminal
        ) {
          if (canBreakTile(this.world, playerCtx, tx, ty, reach).ok) {
            return { tx, ty };
          }
          if (blocksJoystickBreakRay(regCtx)) {
            return { tx, ty };
          }
        }
      }
      // Pass 2: Break background tiles in front if no foreground target was hit
      for (const { tx, ty } of inFrontTiles) {
        if (canBreakTile(this.world, playerCtx, tx, ty, reach).ok) {
          return { tx, ty };
        }
      }
      // Pass 3: Fallback to player's own tile if aiming straight down/up
      if (canBreakTile(this.world, playerCtx, ptx, pty, reach).ok) {
        return { tx: ptx, ty: pty };
      }
      return firstFrontTile;
    }

    if (activeItemId === ITEM_IDS.WRENCH) {
      for (const { tx, ty } of inFrontTiles) {
        if (this.isWrenchInteractable(tx, ty)) {
          return { tx, ty };
        }
      }
      return firstFrontTile;
    }

    if (selectedDef?.toolKind === 'hoe') {
      for (const { tx, ty } of rayTiles) {
        if (canPlowTile(this.world, playerCtx, tx, ty, reach).ok) {
          return { tx, ty };
        }
      }
      return firstFrontTile;
    }

    if (selectedDef?.toolKind === 'rod') {
      for (const { tx, ty } of inFrontTiles) {
        const idx = tileIndexIn(this.world, tx, ty);
        if ((this.world.fluidLevel?.[idx] ?? 0) > 0) {
          return { tx, ty };
        }
      }
      return firstFrontTile;
    }

    if (isShifterOrbItem(activeItemId)) {
      for (const { tx, ty } of rayTiles) {
        if (this.world.fg[tileIndexIn(this.world, tx, ty)] === ITEM_IDS.SCENIC_MODULATOR) {
          return { tx, ty };
        }
      }
      return firstFrontTile;
    }

    // Placing blocks / seeds / backgrounds / locks / machines: prioritize tiles in front first
    for (const { tx, ty } of inFrontTiles) {
      if (canPlaceTile(this.world, playerCtx, activeItemId, tx, ty, reach).ok) {
        return { tx, ty };
      }
      const idx = tileIndexIn(this.world, tx, ty);
      const fgId = this.world.fg[idx];
      if (
        selectedDef?.category !== 'background' &&
        fgId !== ITEM_IDS.AIR &&
        CATALOG[fgId]?.collision === 'solid'
      ) {
        return firstFrontTile;
      }
    }

    for (const { tx, ty } of rayTiles) {
      if (canPlaceTile(this.world, playerCtx, activeItemId, tx, ty, reach).ok) {
        return { tx, ty };
      }
    }

    return firstFrontTile;
  }

  private getEffectiveInteractItemId(): number {
    return this.selectedItemId;
  }

  private tryInteractFacing() {
    const { tx, ty } = this.getTargetTileFacing();
    this.performTileInteraction(tx, ty, undefined, false);
  }

  private tryInteractAtCursor() {
    const { tx, ty } = this.getTargetTileFromCursor();
    this.performTileInteraction(tx, ty, undefined, true);
  }

  private getTileInteractability(tx: number, ty: number) {
    if (!inBoundsWorld(this.world, tx, ty)) {
      return {
        interactable: false,
        restricted: false,
        canEditDoor: false,
        canEditSign: false,
      };
    }
    const regCtx = buildTileRegistryContext(this.world, tx, ty, this.selectedItemId);
    const { fgId, bgId } = regCtx;
    const isDoor = isDoorBlock(bgId) || isDoorBlock(fgId);
    const isSign = Boolean(CATALOG[fgId]?.key.includes('sign'));
    const isSpecialBlock = isRegistrySpecialBlock(regCtx);

    const canEditDoor = isDoor
      ? this.world.name === 'NEXUS'
        ? true
        : (!isSystemWorld(this.world.name) &&
            hasEditPermission(this.world, this.localPlayerId, tx, ty, 'build')) ||
          this.adminWorldEdit
      : false;
    const canEditSign = isSign
      ? (!isSystemWorld(this.world.name) &&
          hasEditPermission(this.world, this.localPlayerId, tx, ty, 'interact')) ||
        this.adminWorldEdit
      : false;

    if (isSpecialBlock) {
      return { interactable: true, restricted: false, canEditDoor, canEditSign };
    }
    if (isDoor) {
      return {
        interactable: canEditDoor,
        restricted: !canEditDoor,
        canEditDoor,
        canEditSign: false,
      };
    }
    if (isSign) {
      return {
        interactable: canEditSign,
        restricted: !canEditSign,
        canEditDoor: false,
        canEditSign,
      };
    }
    return { interactable: false, restricted: false, canEditDoor: false, canEditSign: false };
  }

  private isWrenchInteractable(tx: number, ty: number): boolean {
    return this.getTileInteractability(tx, ty).interactable;
  }

  public emitInspectAt(tx: number, ty: number, quiet = false, doorMode: 'use' | 'edit' = 'edit') {
    if (!inBoundsWorld(this.world, tx, ty)) return;
    const idx = tileIndexIn(this.world, tx, ty);
    const key = `${tx},${ty}`;
    const rawFgId = this.world.fg[idx];
    const bgId = this.world.bg[idx];
    const stand = getMarketStandAt(this.world, tx, ty);
    const riftTerminal = getRiftTerminalAt(this.world, tx, ty);
    const digichange = getPixobyteDigichangeAt(this.world, tx, ty);
    const isBgVaultbox = rawFgId === ITEM_IDS.AIR && bgId === ITEM_IDS.VAULTBOX;
    const isBgFishArchive = rawFgId === ITEM_IDS.AIR && bgId === ITEM_IDS.FISH_ARCHIVE;
    const isBgGuestbook = rawFgId === ITEM_IDS.AIR && bgId === ITEM_IDS.GUESTBOOK;
    const fgId = stand
      ? stand.itemId
      : riftTerminal
        ? ITEM_IDS.RIFT_TERMINAL_NPC
        : digichange
          ? ITEM_IDS.PIXOBYTE_DIGICHANGE
          : isBgVaultbox
            ? ITEM_IDS.VAULTBOX
            : isBgFishArchive
              ? ITEM_IDS.FISH_ARCHIVE
              : isBgGuestbook
                ? ITEM_IDS.GUESTBOOK
                : rawFgId;
    const fgDef = getItemDef(fgId);
    const bgDef = getItemDef(bgId);
    const hasFurnace = fgId === ITEM_IDS.STONE_FURNACE || bgId === ITEM_IDS.STONE_FURNACE;
    const isDoor = isDoorBlock(bgId) || isDoorBlock(fgId);
    const { interactable, canEditDoor, canEditSign } = this.getTileInteractability(tx, ty);
    if (!interactable) return;

    const isReservoir = isWaterReservoirAt(this.world, tx, ty);
    const homeworldV2 = isHomeworldV2(this.world);
    const syncedReservoir = homeworldV2
      ? syncReservoirState(this.world.reservoir ?? createDefaultReservoirState(Date.now()), Date.now())
      : null;

    openingFrameTick(6);
    if (!quiet) soundEngine.uiClick();
    this.callbacks.onInspectTile?.({
      tx: stand
        ? stand.anchorX
        : riftTerminal
          ? riftTerminal.anchorX
          : digichange
            ? digichange.anchorX
            : isReservoir
              ? HOMEWORLD_RESERVOIR_MIN_X
              : tx,
      ty: stand
        ? stand.anchorY
        : riftTerminal
          ? riftTerminal.anchorY
          : digichange
            ? digichange.bottomY
            : isReservoir
              ? HOMEWORLD_RESERVOIR_MAX_Y
              : ty,
      fgId,
      fgName: isReservoir
        ? 'Water Reservoir'
        : riftTerminal
          ? 'Rift Gate Terminal'
          : digichange
            ? 'Pixobyte Digichange'
            : isBgVaultbox
              ? 'Vaultbox'
              : isBgFishArchive
                ? 'Fish Archive'
                : isBgGuestbook
                  ? 'Guestbook'
                  : fgId === ITEM_IDS.AIR && bgId === ITEM_IDS.STONE_FURNACE
                    ? 'Stone Furnace'
                    : (fgDef?.name ?? 'Air'),
      bgName: bgDef?.name ?? 'Open Sky',
      worldLock: fgId === ITEM_IDS.WORLD_CORE ? this.world.worldLock : null,
      areaLock: getCoveringAreaLock(this.world, tx, ty),
      shareLock: this.world.shareLocks?.[key] ?? null,
      isLandlord: stand?.kind === 'landlord' || fgId === ITEM_IDS.LANDLORD_NPC,
      isGreensVendor: stand?.kind === 'greens_vendor' || fgId === ITEM_IDS.GREENS_VENDOR_NPC,
      isRiftTerminal: Boolean(riftTerminal) || fgId === ITEM_IDS.RIFT_TERMINAL_NPC,
      isWorldCore: fgId === ITEM_IDS.WORLD_CORE,
      isWaterReservoir: isReservoir,
      isHomeworldV2: homeworldV2,
      reservoir: syncedReservoir,
      vendingMachine: fgId === ITEM_IDS.VENDING_MACHINE ? (this.world.vendingMachines?.[key] ?? null) : null,
      furnace: hasFurnace ? (this.world.furnaces?.[key] ?? null) : null,
      oreCrusher:
        fgId === ITEM_IDS.ORE_CRUSHER
          ? (this.world.oreCrushers?.[key] ?? {
              x: tx,
              y: ty,
              ownerId: this.world.worldLock?.ownerId ?? '',
              recipeId: null,
              batchQty: 1,
              startedAt: 0,
              finishesAt: 0,
              readyOutputItemId: 0,
              readyOutputQty: 0,
            })
          : null,
      bfgCollector: null,
      isExchangeTerminal: false,
      isPixobyteDigichange: Boolean(digichange) || fgId === ITEM_IDS.PIXOBYTE_DIGICHANGE || bgId === ITEM_IDS.PIXOBYTE_DIGICHANGE,
      isScenicModulator: fgId === ITEM_IDS.SCENIC_MODULATOR,
      sceneryTheme: this.world.sceneryTheme ?? 'baseline',
      preselectedOrbItemId: isShifterOrbItem(this.selectedItemId) ? this.selectedItemId : null,
      signText: canEditSign && Boolean(CATALOG[fgId]?.key.includes('sign')) ? (this.world.signs?.[key] ?? '') : null,
      matteragenEngine:
        fgId >= ITEM_IDS.MATTERAGEN_BOTANICAL && fgId <= ITEM_IDS.MATTERAGEN_COSMIC
          ? (this.world.matteragenEngines?.[key] ?? null)
          : null,
      atmMachine: fgId === ITEM_IDS.ATM_MACHINE ? (this.world.atmMachines?.[key] ?? null) : null,
      vaultbox: fgId === ITEM_IDS.VAULTBOX || bgId === ITEM_IDS.VAULTBOX ? (this.world.vaultboxes?.[key] ?? null) : null,
      displayBlock:
        fgId === ITEM_IDS.DISPLAY_BLOCK
          ? (this.world.displayBlocks?.[key] ?? {
              x: tx,
              y: ty,
              ownerId: this.world.worldLock?.ownerId ?? '',
              ownerName: this.world.worldLock?.ownerName ?? 'Owner',
              item: null,
            })
          : null,
      guestbook:
        bgId === ITEM_IDS.GUESTBOOK
          ? (this.world.guestbooks?.[key] ?? {
              x: tx,
              y: ty,
              ownerId: this.world.worldLock?.ownerId ?? '',
              ownerName: this.world.worldLock?.ownerName ?? 'Owner',
              title: 'Guestbook',
              entries: [],
            })
          : null,
      fishArchive:
        fgId === ITEM_IDS.FISH_ARCHIVE || bgId === ITEM_IDS.FISH_ARCHIVE
          ? (this.world.fishArchives?.[key] ?? null)
          : null,
      mannequin:
        fgId === ITEM_IDS.MANNEQUIN || bgId === ITEM_IDS.MANNEQUIN
          ? {
              x: tx,
              y: ty,
              ownerId:
                this.world.mannequinBlocks?.[key]?.ownerId ??
                this.world.worldLock?.ownerId ??
                '',
              ownerName:
                this.world.mannequinBlocks?.[key]?.ownerName ??
                this.world.worldLock?.ownerName ??
                'Owner',
              slots: normalizeMannequinSlots(this.world.mannequinBlocks?.[key]?.slots),
            }
          : null,
      bgId,
      isDoor,
      isNexusDoor: isDoor && this.world.name === 'NEXUS',
      doorMode: isDoor ? (this.world.name === 'NEXUS' ? 'use' : doorMode) : undefined,
      canEditDoor,
      canEditSign,
      doorLink: isDoor ? (this.world.doorLinks?.[key] ?? null) : null,
    });
  }

  private updateActionDirectionToTile(tx: number, ty: number) {
    const shoulderX = this.body.x + PLAYER_WIDTH * 0.5;
    const shoulderY = this.body.y + PLAYER_HEIGHT * 0.42;
    const targetX = tx * TILE_SIZE + TILE_SIZE * 0.5;
    const targetY = ty * TILE_SIZE + TILE_SIZE * 0.5;
    const dx = targetX - shoulderX;
    const dy = targetY - shoulderY;

    if (this.punchStick.active && Math.hypot(this.punchStick.dx, this.punchStick.dy) > 0.12) {
      this.actionAimX = this.punchStick.dx * 60;
      this.actionAimY = this.punchStick.dy * 60;
      if (Math.abs(this.punchStick.dx) > 0.1) {
        this.body.facing = this.punchStick.dx >= 0 ? 1 : -1;
      } else if (Math.abs(dx) > 4) {
        this.body.facing = dx >= 0 ? 1 : -1;
      }
    } else {
      this.actionAimX = dx;
      this.actionAimY = dy;
      if (Math.abs(dx) > 4) {
        this.body.facing = dx >= 0 ? 1 : -1;
      }
    }
    this.actionFacing = this.body.facing;
  }

  private performTileInteraction(
    tx: number,
    ty: number,
    lockedStrokeMode?: 'place' | 'break' | 'plow' | 'interact',
    fromDirectTileTap = true
  ) {
    if (this.portalTransition?.kind === 'leave') return;
    if (this.punchTimer > 0) return;
    if (!inBoundsWorld(this.world, tx, ty)) return;

    if (this.vaultboxPlacementMode) {
      this.punchTimer = 0.22;
      this.mouseDown = false;
      const check = canPlaceWorldCoreVaultbox(this.world, tx, ty);
      if (check.ok) {
        soundEngine.placeBlock(ITEM_IDS.VAULTBOX);
        this.vaultboxPlacementMode = false;
        this.callbacks.onPlaceWorldCoreVaultbox?.(tx, ty);
      } else {
        soundEngine.uiClick();
        this.queuePlayerAnnouncement(check.reason ?? 'Select a highlighted green tile', 'ruby');
      }
      return;
    }

    if (this.fishArchivePlacementMode) {
      this.punchTimer = 0.22;
      this.mouseDown = false;
      const check = canPlaceWorldCoreFishArchive(this.world, tx, ty);
      if (check.ok) {
        soundEngine.placeBlock(ITEM_IDS.FISH_ARCHIVE);
        this.fishArchivePlacementMode = false;
        this.callbacks.onPlaceWorldCoreFishArchive?.(tx, ty);
      } else {
        soundEngine.uiClick();
        this.queuePlayerAnnouncement(check.reason ?? 'Select a highlighted cyan tile', 'ruby');
      }
      return;
    }

    if (this.matteragenRelocateSource) {
      this.punchTimer = 0.22;
      this.mouseDown = false;
      const src = this.matteragenRelocateSource;
      const dstIdx = tileIndexIn(this.world, tx, ty);
      const dstKey = `${tx},${ty}`;
      const dstFg = this.world.fg[dstIdx];
      const hasPlant = Boolean(this.world.plants?.[dstKey]);
      const belowY = ty + 1;
      const belowFg =
        belowY < worldHeight(this.world)
          ? this.world.fg[tileIndexIn(this.world, tx, belowY)]
          : ITEM_IDS.BEDROCK;
      const belowCol = CATALOG[belowFg]?.collision;
      const hasSolidSupport =
        belowFg !== ITEM_IDS.AIR && (belowCol === 'solid' || belowCol === 'platform');
      const inArea = isHomeworldV2(this.world)
        ? isInHomeworldBuildArea(this.world, tx, ty)
        : !isWaterReservoirAt(this.world, tx, ty);
      if (tx === src.tx && ty === src.ty) {
        this.matteragenRelocateSource = null;
        this.queuePlayerAnnouncement('Relocation cancelled', 'info');
      } else if (!inArea) {
        soundEngine.uiClick();
        this.queuePlayerAnnouncement('Choose a tile inside your Homeworld building area', 'ruby');
      } else if (dstFg !== ITEM_IDS.AIR || hasPlant) {
        soundEngine.uiClick();
        this.queuePlayerAnnouncement('Destination tile must be empty', 'ruby');
      } else if (!hasSolidSupport) {
        soundEngine.uiClick();
        this.queuePlayerAnnouncement('Matteragen requires solid ground directly underneath', 'ruby');
      } else {
        soundEngine.placeBlock(ITEM_IDS.MATTERAGEN_BOTANICAL);
        this.matteragenRelocateSource = null;
        this.callbacks.onRelocateMatteragen?.(src.tx, src.ty, tx, ty);
      }
      return;
    }

    this.updateActionDirectionToTile(tx, ty);
    const playerCtx = {
      id: this.localPlayerId,
      x: this.body.x,
      y: this.body.y,
      adminWorldEdit: this.adminWorldEdit,
    };
    const reach = this.adminWorldEdit
      ? Math.max(12, this.gameConfig.mechanics.reachTiles)
      : this.gameConfig.mechanics.reachTiles;
    const activeItemId = this.getEffectiveInteractItemId();
    const selectedDef = getItemDef(activeItemId);

    if (activeItemId === ITEM_IDS.WRENCH) {
      this.punchTimer = 0.25;
      this.mouseDown = false;
      const access = this.getTileInteractability(tx, ty);
      if (access.interactable) {
        if (!this.adminWorldEdit && !isWithinReach(playerCtx, tx, ty, reach)) {
          this.queuePlayerAnnouncement('Out of reach', 'ruby');
          return;
        }
        this.emitInspectAt(tx, ty, false, 'edit');
      } else if (access.restricted) {
        soundEngine.uiClick();
        this.queuePlayerAnnouncement('Access Restricted', 'ruby');
      }
      return;
    }

    const tileIdx = tileIndexIn(this.world, tx, ty);
    const targetFgId = this.world.fg[tileIdx];
    const targetBgId = this.world.bg[tileIdx];
    const targetHasDoor = isDoorBlock(targetBgId) || isDoorBlock(targetFgId);
    const isBreakTool = activeItemId === ITEM_IDS.FIST || selectedDef?.toolKind === 'pickaxe';
    const allowSmartInteract = !lockedStrokeMode || lockedStrokeMode === 'interact';
    const regCtx = buildTileRegistryContext(this.world, tx, ty, activeItemId);
    if (allowSmartInteract && !(this.adminWorldEdit && isBreakTool)) {
      if (
        Boolean(getEntrancePortalAt(this.world, tx, ty)) &&
        this.world.name !== 'NEXUS' &&
        activeItemId === ITEM_IDS.FIST
      ) {
        this.punchTimer = 0.3;
        this.punchAnimTimer = PUNCH_ANIM_DURATION;
        this.mouseDown = false;
        soundEngine.uiClick();
        this.portalTransition = {
          kind: 'leave',
          progress: 0,
          duration: 0.65,
          startX: this.body.x,
          triggered: false,
        };
        return;
      }
      if (targetHasDoor && this.world.name === 'NEXUS') {
        this.punchTimer = 0.25;
        this.punchAnimTimer = PUNCH_ANIM_DURATION;
        this.mouseDown = false;
        this.emitInspectAt(tx, ty, false, 'use');
        return;
      }
      if (targetHasDoor && this.world.doorLinks?.[regCtx.key] && activeItemId === ITEM_IDS.FIST) {
        this.punchTimer = 0.25;
        this.punchAnimTimer = PUNCH_ANIM_DURATION;
        this.mouseDown = false;
        soundEngine.uiClick();
        this.callbacks.onUseDoor?.(tx, ty);
        return;
      }
      if (shouldSmartInteractOnTap(regCtx)) {
        this.punchTimer = 0.25;
        this.mouseDown = false;
        this.emitInspectAt(tx, ty);
        return;
      }
    }

    if (selectedDef?.category === 'consumable') {
      if (isShifterOrbItem(activeItemId)) {
        if (
          inBoundsWorld(this.world, tx, ty) &&
          this.world.fg[tileIndexIn(this.world, tx, ty)] === ITEM_IDS.SCENIC_MODULATOR
        ) {
          if (!this.adminWorldEdit && !isWithinReach(playerCtx, tx, ty, reach)) {
            this.punchTimer = 0.22;
            this.mouseDown = false;
            this.queuePlayerAnnouncement('Out of reach', 'ruby');
            return;
          }
          this.punchTimer = 0.25;
          this.punchAnimTimer = PUNCH_ANIM_DURATION;
          this.mouseDown = false;
          soundEngine.uiClick();
          this.callbacks.onApplyShifterOrb?.(tx, ty, activeItemId);
          return;
        }
        this.punchTimer = 0.3;
        this.mouseDown = false;
        this.callbacks.onSystemNotice?.(
          'Tap directly on a placed Scenic Modulator while holding this Shifter Orb.',
          'info'
        );
        return;
      }
      this.punchTimer = 0.4;
      soundEngine.uiClick();
      this.callbacks.onUseConsumable?.(activeItemId);
      return;
    }

    if (selectedDef?.toolKind === 'hoe') {
      this.punchTimer = 0.22;
      this.punchAnimTimer = PUNCH_ANIM_DURATION;
      const check = canPlowTile(this.world, playerCtx, tx, ty, reach);
      soundEngine.swingTool(activeItemId);
      if (check.ok) {
        const cx = tx * TILE_SIZE + TILE_SIZE * 0.5;
        const cy = ty * TILE_SIZE + 8;
        const hoeProfile = getWornHandToolSlashVfxProfile(activeItemId, this.localEquipped?.hand);
        this.spawnDust(cx, cy, 8, hoeProfile.dustColor);
        this.spawnSparks(cx, cy, 4, hoeProfile.sparkColor);
        this.spawnSparks(cx, cy, 3, hoeProfile.secondarySparkColor);
        this.pushBrushTrail(tx, ty, 'plow');
        this.callbacks.onPlowTile?.(tx, ty, this.adminWorldEdit);
      }
      return;
    }

    if (this.localFishingPhase !== 'IDLE_READY') {
      if (this.localFishingPhase === 'STRIKE_WINDOW' || this.localFishingPhase === 'LAND_READY') {
        this.punchTimer = 0.2;
        this.callbacks.onFishingActionPress?.();
      }
      return;
    }

    const activeRodId = this.getActiveWornFishingRodId();
    if (activeRodId) {
      // Strictly tap a highlighted surface water tile within 2 blocks to cast
      if (!fromDirectTileTap) {
        return;
      }
      const validTargets = this.getFishableSurfaceTargets();
      const hitTarget = validTargets.find((t) => t.tx === tx && t.ty === ty);
      if (!hitTarget) {
        return;
      }
      if (!hitTarget.canCastWithRod) {
        this.punchTimer = 0.45;
        const rodProfile = getRodProfile(activeRodId, this.gameConfig.fishing?.system);
        const waterName =
          hitTarget.waterDepth === 3
            ? 'Darkdepth Water'
            : hitTarget.waterDepth === 2
              ? 'Ocean Water'
              : 'Shallow Water';
        this.queuePlayerAnnouncement(
          `${rodProfile?.name ?? 'Your Rod'} cannot fish in ${waterName}! Equip a higher-tier rod.`,
          'ruby'
        );
        return;
      }
      if (!this.selectedBaitItemId || !isBaitItem(this.selectedBaitItemId)) {
        this.punchTimer = 0.45;
        this.queuePlayerAnnouncement('Equip a Bait / Lure in your Wardrobe Bait slot to cast!', 'ruby');
        return;
      }
      this.punchTimer = 0.45;
      this.body.facing = hitTarget.tx * TILE_SIZE + TILE_SIZE * 0.5 >= this.body.x + PLAYER_WIDTH * 0.5 ? 1 : -1;
      this.callbacks.onCastFishing?.(hitTarget.tx, hitTarget.ty, activeRodId, this.selectedBaitItemId);
      return;
    }

    if (activeItemId === ITEM_IDS.FIST || selectedDef?.toolKind === 'pickaxe') {
      const baseCd = this.gameConfig.mechanics.punchCooldownMs / 1000;
      const toolFactor =
        selectedDef?.toolKind === 'pickaxe'
          ? (selectedDef.toolPower ?? 2) >= 4
            ? 0.72
            : (selectedDef.toolPower ?? 2) >= 3
              ? 0.82
              : 0.90
          : 1;
      const buffFactor = this.getActiveBuffBonusPct('break_speed') > 0 ? 0.75 : 1;
      this.punchTimer = this.adminWorldEdit ? 0.08 : Math.max(0.08, baseCd * toolFactor * buffFactor);
      this.punchAnimTimer = PUNCH_ANIM_DURATION;
      const check = canBreakTile(this.world, playerCtx, tx, ty, reach);
      soundEngine.swingTool(activeItemId);
      if (check.ok) {
        this.pushBrushTrail(tx, ty, 'break');
        this.callbacks.onPunchTile?.(tx, ty, activeItemId, this.adminWorldEdit);
      } else if (allowSmartInteract && shouldInspectOnBlockedBreak(regCtx)) {
        this.emitInspectAt(tx, ty);
      }
      return;
    }

    // Placing block / background / seed / lock / fluid / machine
    this.punchTimer = this.adminWorldEdit ? 0.09 : PLACE_COOLDOWN;
    const check = canPlaceTile(this.world, playerCtx, activeItemId, tx, ty, reach);
    if (check.ok) {
      this.placeAnimTimer = PLACE_ANIM_DURATION;
      this.pushBrushTrail(tx, ty, 'place');
      if (check.layer === 'seed') soundEngine.plant();
      else soundEngine.placeBlock(activeItemId);
      this.callbacks.onPlaceTile?.(tx, ty, activeItemId, this.adminWorldEdit);
    }
  }

  private pushBrushTrail(tx: number, ty: number, kind: 'place' | 'break' | 'plow') {
    if (this.brushTrails.length > 28) {
      const oldest = this.brushTrails.shift();
      if (oldest) this.brushTrailPool.release(oldest);
    }
    const entry = this.brushTrailPool.acquire();
    entry.tx = tx;
    entry.ty = ty;
    entry.kind = kind;
    entry.life = 0.2;
    entry.maxLife = 0.2;
    this.brushTrails.push(entry);
  }

  private detectSmartContextAt(tx: number, ty: number): SmartContextAction | null {
    if (!inBoundsWorld(this.world, tx, ty)) return null;
    return detectRegistrySmartContext(buildTileRegistryContext(this.world, tx, ty, this.selectedItemId));
  }

  private updateSmartContextAction() {
    if (
      this.mode !== 'playing' ||
      this.vaultboxPlacementMode ||
      this.fishArchivePlacementMode ||
      this.matteragenRelocateSource !== null ||
      this.portalTransition
    ) {
      if (this.currentContextAction !== null) {
        this.currentContextAction = null;
        this.lastContextActionKey = '';
        this.callbacks.onContextActionChange?.(null);
      }
      return;
    }

    const playerCtx = {
      id: this.localPlayerId,
      x: this.body.x,
      y: this.body.y,
      adminWorldEdit: this.adminWorldEdit,
    };
    const reach = this.adminWorldEdit
      ? Math.max(12, this.gameConfig.mechanics.reachTiles)
      : this.gameConfig.mechanics.reachTiles;

    let best: SmartContextAction | null = null;

    // 1. Prioritize hovered tile if within reach
    if (this.mouseInCanvas) {
      const { tx, ty } = this.getTargetTileFromCursor();
      if (this.adminWorldEdit || isWithinReach(playerCtx, tx, ty, reach)) {
        best = this.detectSmartContextAt(tx, ty);
      }
    }

    // 2. Otherwise find the nearest reachable interactable around the player (great for mobile & keyboard)
    if (!best) {
      const pcx = (this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE;
      const pcy = (this.body.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE;
      const baseTx = Math.floor(pcx);
      const baseTy = Math.floor(pcy);
      const ww = worldWidth(this.world);
      const wh = worldHeight(this.world);
      const scanR = Math.min(3, Math.ceil(reach));
      let bestDistSq = Infinity;
      for (let dy = -scanR; dy <= scanR; dy++) {
        for (let dx = -scanR; dx <= scanR; dx++) {
          const tx = baseTx + dx;
          const ty = baseTy + dy;
          if (tx < 0 || tx >= ww || ty < 0 || ty >= wh) continue;
          if (!isWithinReach(playerCtx, tx, ty, reach)) continue;
          const cand = this.detectSmartContextAt(tx, ty);
          if (!cand) continue;
          const dSq = (tx + 0.5 - pcx) ** 2 + (ty + 0.5 - pcy) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = cand;
          }
        }
      }
    }

    const nextKey = best
      ? `${best.tx},${best.ty}|${best.label}|${best.verb}|${best.tone}|${best.actionKind}`
      : '';
    if (nextKey !== this.lastContextActionKey) {
      this.lastContextActionKey = nextKey;
      this.currentContextAction = best;
      this.callbacks.onContextActionChange?.(best);
    }
  }

  public triggerContextAction() {
    const act = this.currentContextAction;
    if (!act || this.mode !== 'playing') return;
    if (act.actionKind === 'portal') {
      soundEngine.uiClick();
      this.portalTransition = {
        kind: 'leave',
        progress: 0,
        duration: 0.65,
        startX: this.body.x,
        triggered: false,
      };
      return;
    }
    if (act.actionKind === 'door') {
      soundEngine.uiClick();
      if (this.world.name === 'NEXUS') {
        this.emitInspectAt(act.tx, act.ty, false, 'use');
      } else {
        this.callbacks.onUseDoor?.(act.tx, act.ty);
      }
      return;
    }
    if (act.actionKind === 'harvest') {
      soundEngine.swingTool(ITEM_IDS.FIST);
      this.punchAnimTimer = PUNCH_ANIM_DURATION;
      this.callbacks.onPunchTile?.(act.tx, act.ty, ITEM_IDS.FIST, this.adminWorldEdit);
      return;
    }
    soundEngine.uiClick();
    this.emitInspectAt(act.tx, act.ty);
  }

  private allocParticle(): Particle {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    return p;
  }

  private spawnShards(
    x: number,
    y: number,
    count: number,
    primary: string,
    secondary: string,
    accent: string,
    biasX: number
  ) {
    for (let i = 0; i < count; i++) {
      const p = this.allocParticle();
      p.active = true;
      p.shape = 'shard';
      p.x = x + (Math.random() - 0.5) * 16;
      p.y = y + (Math.random() - 0.5) * 16;
      const ang = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 165;
      p.vx = Math.cos(ang) * spd + biasX * (35 + Math.random() * 45);
      p.vy = Math.sin(ang) * spd - 95 - Math.random() * 60;
      p.maxLife = 0.34 + Math.random() * 0.32;
      p.life = p.maxLife;
      p.size = 5 + Math.floor(Math.random() * 5);
      p.endSize = 2;
      p.gravity = 520;
      p.drag = 0.965;
      p.rot = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 18;
      p.color = i % 3 === 0 ? secondary : primary;
      p.accentColor = accent;
    }
  }

  private spawnSparks(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const p = this.allocParticle();
      p.active = true;
      p.shape = 'spark';
      p.x = x + (Math.random() - 0.5) * 12;
      p.y = y + (Math.random() - 0.5) * 12;
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 180;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 45;
      p.maxLife = 0.18 + Math.random() * 0.22;
      p.life = p.maxLife;
      p.size = 3 + Math.floor(Math.random() * 3);
      p.endSize = 1;
      p.gravity = 160;
      p.drag = 0.92;
      p.rot = 0;
      p.vRot = 0;
      p.color = color;
      p.accentColor = '#ffffff';
    }
  }

  private spawnDust(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const p = this.allocParticle();
      p.active = true;
      p.shape = 'dust';
      p.x = x + (Math.random() - 0.5) * 18;
      p.y = y + (Math.random() - 0.5) * 8;
      p.vx = (Math.random() - 0.5) * 75;
      p.vy = -18 - Math.random() * 48;
      p.maxLife = 0.28 + Math.random() * 0.22;
      p.life = p.maxLife;
      p.size = 5 + Math.floor(Math.random() * 4);
      p.endSize = 8;
      p.gravity = -18;
      p.drag = 0.9;
      p.rot = 0;
      p.vRot = 0;
      p.color = color;
      p.accentColor = color;
    }
  }

  private spawnRing(x: number, y: number, maxRadius: number, color: string, duration = 0.26) {
    const p = this.allocParticle();
    p.active = true;
    p.shape = 'ring';
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.maxLife = duration;
    p.life = duration;
    p.size = 6;
    p.endSize = maxRadius;
    p.gravity = 0;
    p.drag = 1;
    p.rot = 0;
    p.vRot = 0;
    p.color = color;
    p.accentColor = '#ffffff';
  }

  private spawnPlus(x: number, y: number, color: string) {
    const p = this.allocParticle();
    p.active = true;
    p.shape = 'plus';
    p.x = x + (Math.random() - 0.5) * 24;
    p.y = y + (Math.random() - 0.5) * 16;
    p.vx = (Math.random() - 0.5) * 14;
    p.vy = -24 - Math.random() * 20;
    p.maxLife = 0.48 + Math.random() * 0.25;
    p.life = p.maxLife;
    p.size = 5;
    p.endSize = 5;
    p.gravity = -10;
    p.drag = 0.97;
    p.rot = 0;
    p.vRot = 0;
    p.color = color;
    p.accentColor = '#ffffff';
  }

  private spawnPopup(x: number, y: number, text: string, color: string) {
    if (this.popups.length >= MAX_POPUPS) {
      const oldest = this.popups.shift();
      if (oldest) this.popupPool.release(oldest);
    }
    const pop = this.popupPool.acquire();
    pop.x = x;
    pop.y = y;
    pop.vy = -34;
    pop.text = text;
    pop.color = color;
    pop.life = 1.05;
    pop.maxLife = 1.05;
    this.popups.push(pop);
  }

  public queuePlayerAnnouncement(
    text: string,
    tone: 'info' | 'gold' | 'emerald' | 'ruby' = 'info'
  ) {
    const clean = text.trim();
    if (!clean) return;

    // Pure gem balance changes are announced exclusively by the smooth HUD balance ticker
    if (
      /^\+?\d[\d,]*\s*(G|GEMS?)\b!*$/i.test(clean) ||
      /^Granted\s+\+\d[\d,]*\s+Gems\.?$/i.test(clean)
    ) {
      return;
    }

    // If an ATM collection notice includes a Core Token transfer, log the Core Token milestone
    // while suppressing the redundant gem-only text announcement
    if (/^Collected\s+\d[\d,]*\s+Gems\s+from\s+ATM\s+Machine!/i.test(clean)) {
      if (/Core\s+Token\s+transferred\s+to\s+WorldCore/i.test(clean)) {
        this.callbacks.onSystemNotice?.('+1 Core Token transferred to WorldCore!', 'gold');
      }
      return;
    }

    // Route all remaining player action / system notices to the Chat System Log tab
    this.playerAnnouncements = [];
    this.callbacks.onSystemNotice?.(clean, tone);
  }

  private snapCameraToPlayer() {
    const effScale = this.getEffectiveViewScale();
    const viewW = (this.cssWidth || 960) / effScale;
    const viewH = (this.cssHeight || 540) / effScale;
    const wPx = worldWidth(this.world) * TILE_SIZE;
    const hPx = worldHeight(this.world) * TILE_SIZE;
    const targetX = this.body.x + PLAYER_WIDTH * 0.5 - viewW * 0.5;
    const targetY = this.body.y + PLAYER_HEIGHT * 0.5 - viewH * 0.54;
    this.camX = Math.max(0, Math.min(Math.max(0, wPx - viewW), targetX));
    this.camY = Math.max(0, Math.min(Math.max(0, hPx - viewH), targetY));
  }

  private loop = (nowMs: number) => {
    const frameStart = performance.now();
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.update(dt, nowMs);
    this.isRendering = true;
    try {
      this.render(nowMs);
    } finally {
      this.isRendering = false;
    }

    const frameWorkMs = performance.now() - frameStart;
    const isWebDriver = typeof navigator !== 'undefined' && navigator.webdriver;
    if (frameWorkMs > 2 || isWebDriver) {
      this.throttleTimerId = window.setTimeout(() => {
        this.rafId = requestAnimationFrame(this.loop);
      }, isWebDriver ? 110 : 24);
    } else {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number, nowMs: number) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;
    }
    const popDrag = Math.pow(0.95, dt * 60);
    compactActiveList(
      this.popups,
      (pop) => {
        pop.life -= dt;
        if (pop.life <= 0) return false;
        pop.y += pop.vy * dt;
        pop.vy *= popDrag;
        return true;
      },
      this.popupPool
    );
    compactActiveList(this.playerAnnouncements, (ann) => {
      ann.life -= dt;
      return ann.life > 0;
    });
    compactActiveList(
      this.brushTrails,
      (tr) => {
        tr.life -= dt;
        return tr.life > 0;
      },
      this.brushTrailPool
    );
    const wantReachRing =
      this.mode === 'playing' &&
      this.showReachRing &&
      !this.vaultboxPlacementMode &&
      !this.fishArchivePlacementMode &&
      this.matteragenRelocateSource === null &&
      (this.mouseInCanvas || this.mouseDown || this.punchStick.active || this.touchState.punchHeld);
    const targetRingAlpha = wantReachRing ? 1 : 0;
    this.reachRingAlpha += (targetRingAlpha - this.reachRingAlpha) * Math.min(1, dt * 11);
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);

    if (this.mode === 'playing') {
      const hasLocalRevealHold =
        this.macroHoldRevealActive &&
        (this.catchRevealAnims.has(this.localPlayerId) ||
          this.escapeRevealAnims.has(this.localPlayerId));
      if (!hasLocalRevealHold && this.macroHoldRevealActive) {
        this.macroHoldRevealActive = false;
      }
      const macroActive = this.localMacroEncounterActive || hasLocalRevealHold;
      if (!macroActive && this.localFishingPhase === 'IDLE_READY') {
        this.hadMacroZoomForCurrentCast = false;
      }
      const targetMacroMult = macroActive ? 2.4 : 1.0;
      const macroDamp = 1 - Math.exp(-6.8 * dt);
      this.fishingMacroZoomMultiplier +=
        (targetMacroMult - this.fishingMacroZoomMultiplier) * macroDamp;
      if (
        targetMacroMult === 1.0 &&
        Math.abs(this.fishingMacroZoomMultiplier - 1.0) < 0.002
      ) {
        this.fishingMacroZoomMultiplier = 1.0;
      }
    }

    const effScale = this.getEffectiveViewScale();
    const viewW = this.cssWidth / effScale;
    const viewH = this.cssHeight / effScale;
    const wPx = worldWidth(this.world) * TILE_SIZE;
    const hPx = worldHeight(this.world) * TILE_SIZE;
    const maxCamX = Math.max(0, wPx - viewW);
    const maxCamY = Math.max(0, hPx - viewH);

    if (this.mode === 'title') {
      this.titlePanTime += dt;
      const panCenter = (wPx - viewW) * (0.5 + 0.35 * Math.sin(this.titlePanTime * 0.14));
      this.camX = Math.max(0, Math.min(maxCamX, panCenter));
      this.camY = Math.max(0, Math.min(maxCamY, this.world.spawnY * TILE_SIZE - viewH * 0.62));
      return;
    }

    if (this.mode === 'paused') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.punchTimer = Math.max(0, this.punchTimer - dt);
    this.punchAnimTimer = Math.max(0, this.punchAnimTimer - dt);
    this.placeAnimTimer = Math.max(0, this.placeAnimTimer - dt);
    this.landAnimTimer = Math.max(0, this.landAnimTimer - dt);

    if (this.portalTransition) {
      this.portalTransition.progress = Math.min(
        1,
        this.portalTransition.progress + dt / Math.max(0.05, this.portalTransition.duration)
      );
      if (this.portalTransition.kind === 'leave') {
        const targetCenterX = this.world.spawnX * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5;
        const walkPhase = Math.min(1, this.portalTransition.progress / 0.55);
        this.body.x =
          this.portalTransition.startX + (targetCenterX - this.portalTransition.startX) * walkPhase;
        this.body.vx = walkPhase < 1 ? (targetCenterX >= this.portalTransition.startX ? 85 : -85) : 0;
        this.body.vy = 0;
        if (Math.abs(targetCenterX - this.portalTransition.startX) > 3) {
          this.body.facing = targetCenterX >= this.portalTransition.startX ? 1 : -1;
        }
        this.body.walkDistance += Math.abs(this.body.vx) * dt;
        if (this.portalTransition.progress >= 1 && !this.portalTransition.triggered) {
          this.portalTransition.triggered = true;
          this.callbacks.onUseEntrancePortal?.();
        }
      } else if (this.portalTransition.progress >= 1) {
        this.portalTransition = null;
      }
    }

    const isLeavingViaPortal = this.portalTransition?.kind === 'leave';

    if (!isLeavingViaPortal) {
      if (this.punchStick.active && this.punchTimer <= 0) {
        if (Math.abs(this.punchStick.dx) > 0.12) {
          this.body.facing = this.punchStick.dx > 0 ? 1 : -1;
        }
        const { tx, ty } = this.getTargetTileFromJoystick();
        this.performTileInteraction(tx, ty);
      } else if (this.mouseDown && this.punchTimer <= 0) {
        const strokeMode = this.dragStroke.mode;
        if (strokeMode === 'interact') {
          // Single-shot interact stroke; do not drag-spam
        } else if (this.dragStroke.queue.length > 0) {
          const nextTile = this.dragStroke.queue.shift()!;
          this.dragStroke.visited.add(`${nextTile.tx},${nextTile.ty}`);
          this.performTileInteraction(nextTile.tx, nextTile.ty, strokeMode ?? undefined);
        } else {
          const { tx, ty } = this.getTargetTileFromCursor();
          const key = `${tx},${ty}`;
          if (strokeMode === 'break' || !this.dragStroke.visited.has(key)) {
            this.dragStroke.visited.add(key);
            this.performTileInteraction(tx, ty, strokeMode ?? undefined);
          }
        }
      } else if (this.touchState.punchHeld && this.punchTimer <= 0) {
        this.tryInteractFacing();
      }
    }

    this.updateSmartContextAction();

    const rawLeft = this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') || this.touchState.left;
    const rawRight = this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') || this.touchState.right;
    const rawDown = this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') || this.touchState.down;
    const rawJumpHeld =
      this.keysHeld.has('Space') ||
      this.keysHeld.has('KeyW') ||
      this.keysHeld.has('ArrowUp') ||
      this.touchState.jumpHeld;

    // Fishing movement rules:
    // - WAITING: player movement cancels cast early
    // - STRIKE_WINDOW / REELING / DAZE_REELER / LAND_READY: lock character movement in one-handed rod stance facing bobber
    const isFishingLocked =
      this.localFishingPhase === 'STRIKE_WINDOW' ||
      this.localFishingPhase === 'REELING' ||
      this.localFishingPhase === 'DAZE_REELER' ||
      this.localFishingPhase === 'LAND_READY';

    if (
      this.localFishingPhase === 'WAITING' &&
      (rawLeft || rawRight || rawJumpHeld || this.jumpJustPressed)
    ) {
      this.callbacks.onFishingEarlyCancel?.();
    }

    const left = !isLeavingViaPortal && !isFishingLocked && rawLeft;
    const right = !isLeavingViaPortal && !isFishingLocked && rawRight;
    const down = !isLeavingViaPortal && !isFishingLocked && rawDown;
    const jumpHeld = !isLeavingViaPortal && !isFishingLocked && rawJumpHeld;

    const speedBonus = this.getActiveBuffBonusPct('move_speed');
    const effMechanics =
      speedBonus > 0
        ? {
            ...this.gameConfig.mechanics,
            moveSpeed: Math.round(this.gameConfig.mechanics.moveSpeed * (1 + speedBonus / 100)),
          }
        : this.gameConfig.mechanics;

    const result = stepPlayerPhysics(
      this.body,
      this.world,
      {
        left,
        right,
        down,
        jumpHeld,
        jumpJustPressed: !isLeavingViaPortal && !isFishingLocked && this.jumpJustPressed,
        equippedBackItemId: this.localEquipped?.back,
      },
      dt,
      effMechanics
    );
    this.jumpJustPressed = false;

    if (isFishingLocked) {
      const localCast = this.activeCasts.get(this.localPlayerId);
      if (localCast) {
        this.body.facing =
          localCast.bobberTx * TILE_SIZE + TILE_SIZE * 0.5 >= this.body.x + PLAYER_WIDTH * 0.5
            ? 1
            : -1;
      }
      this.body.vx = 0;
    }

    // Keep player facing direction strictly consistent with any active breaking/placing action
    if (this.punchStick.active) {
      if (Math.abs(this.punchStick.dx) > 0.1) {
        this.actionFacing = this.punchStick.dx >= 0 ? 1 : -1;
      }
      this.body.facing = this.actionFacing;
      this.actionAimX = this.punchStick.dx * 60;
      this.actionAimY = this.punchStick.dy * 60;
    } else if (this.mouseDown) {
      const { tx, ty } = this.getTargetTileFromCursor();
      this.updateActionDirectionToTile(tx, ty);
      this.body.facing = this.actionFacing;
    } else if (this.punchAnimTimer > 0 || this.placeAnimTimer > 0) {
      this.body.facing = this.actionFacing;
    }

    const footTx = Math.max(0, Math.min(worldWidth(this.world) - 1, Math.floor((this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE)));
    const footTy = Math.max(0, Math.min(worldHeight(this.world) - 1, Math.floor((this.body.y + PLAYER_HEIGHT + 2) / TILE_SIZE)));
    const bodyTy = Math.max(0, Math.min(worldHeight(this.world) - 1, Math.floor((this.body.y + PLAYER_HEIGHT * 0.7) / TILE_SIZE)));
    const groundFgId = this.world.fg[tileIndexIn(this.world, footTx, footTy)];
    const inFluid = (this.world.fluidLevel?.[tileIndexIn(this.world, footTx, bodyTy)] ?? 0) > 0;

    if (result.bounced) {
      soundEngine.jump(true);
      this.stepDistanceAccum = 0;
      this.landAnimTimer = 0;
      this.spawnDust(this.body.x + PLAYER_WIDTH * 0.5, this.body.y + PLAYER_HEIGHT - 2, 6, '#a8f794');
      this.spawnRing(this.body.x + PLAYER_WIDTH * 0.5, this.body.y + PLAYER_HEIGHT, 24, '#a8f794', 0.24);
    } else if (result.propulsionBoosted) {
      soundEngine.jump(false);
      this.stepDistanceAccum = 0;
      this.landAnimTimer = 0;
      const packX = this.body.x + PLAYER_WIDTH * 0.5 - this.body.facing * 9;
      const packY = this.body.y + PLAYER_HEIGHT * 0.58;
      this.spawnDust(packX, packY + 6, 7, '#38bdf8');
      this.spawnSparks(packX, packY + 4, 10, '#67e8f9');
      this.spawnRing(this.body.x + PLAYER_WIDTH * 0.5, this.body.y + PLAYER_HEIGHT - 2, 26, '#38bdf8', 0.22);
    } else if (result.doubleJumped) {
      soundEngine.jump(false);
      this.stepDistanceAccum = 0;
      this.landAnimTimer = 0;
      const wingCenterX = this.body.x + PLAYER_WIDTH * 0.5;
      const wingCenterY = this.body.y + PLAYER_HEIGHT * 0.55;
      this.spawnDust(wingCenterX - 10, wingCenterY, 4, '#e0f2fe');
      this.spawnDust(wingCenterX + 10, wingCenterY, 4, '#e0f2fe');
      this.spawnRing(wingCenterX, this.body.y + PLAYER_HEIGHT - 2, 22, '#bae6fd', 0.2);
    } else if (result.jumped) {
      soundEngine.jump(false);
      this.stepDistanceAccum = 0;
      this.landAnimTimer = 0;
      this.spawnDust(this.body.x + PLAYER_WIDTH * 0.5, this.body.y + PLAYER_HEIGHT - 2, 4, inFluid ? '#7ce2ff' : '#d6c6a8');
    } else if (result.landed) {
      soundEngine.land(groundFgId, inFluid);
      this.stepDistanceAccum = 0;
      this.landAnimTimer = 0.13;
      this.spawnDust(
        this.body.x + PLAYER_WIDTH * 0.5,
        this.body.y + PLAYER_HEIGHT - 2,
        6,
        inFluid ? '#7ce2ff' : '#d6c6a8'
      );
      if (inFluid) {
        this.spawnSparks(this.body.x + PLAYER_WIDTH * 0.5, this.body.y + PLAYER_HEIGHT - 2, 6, '#9ce8ff');
      }
    } else if (this.body.grounded && Math.abs(this.body.vx) > 28) {
      this.stepDistanceAccum += Math.abs(this.body.vx) * dt;
      if (this.stepDistanceAccum >= 34) {
        this.stepDistanceAccum %= 34;
        soundEngine.footstep(groundFgId, inFluid);
        this.spawnDust(
          this.body.x + PLAYER_WIDTH * 0.5 - this.body.facing * 6,
          this.body.y + PLAYER_HEIGHT - 2,
          2,
          inFluid ? '#7ce2ff' : '#d6c6a8'
        );
      }
    } else if (!this.body.grounded || Math.abs(this.body.vx) <= 10) {
      this.stepDistanceAccum = Math.min(this.stepDistanceAccum, 24);
    }

    if (result.hazardHit) {
      soundEngine.hazardHit(result.hazardHit);
      this.spawnSparks(
        this.body.x + PLAYER_WIDTH * 0.5,
        this.body.y + PLAYER_HEIGHT * 0.5,
        14,
        result.hazardHit === 'acid' ? '#62db3c' : '#ff8a6b'
      );
      this.body.x = this.world.spawnX * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5;
      this.body.y = (this.world.spawnY + 1) * TILE_SIZE - PLAYER_HEIGHT;
      this.body.vx = 0;
      this.body.vy = 0;
      this.shakeTrauma = 0.45;
      this.callbacks.onHazardHit?.(result.hazardHit);
    }

    // NEXUS Open-Sky Void Respawn Boundary
    if (
      this.world.name === 'NEXUS' &&
      this.body.y > Math.min(worldHeight(this.world) - 4, 46) * TILE_SIZE
    ) {
      this.body.x = this.world.spawnX * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5;
      this.body.y = (this.world.spawnY + 1) * TILE_SIZE - PLAYER_HEIGHT;
      this.body.vx = 0;
      this.body.vy = 0;
      this.spawnRing(
        this.body.x + PLAYER_WIDTH * 0.5,
        this.body.y + PLAYER_HEIGHT * 0.5,
        36,
        '#e879f9',
        0.35
      );
      this.queuePlayerAnnouncement('Returned to NEXUS Deck', 'info');
    }

    const macroBlend = Math.max(
      0,
      Math.min(1, (this.fishingMacroZoomMultiplier - 1.0) / 1.4)
    );
    const playerFocusX = this.body.x + PLAYER_WIDTH * 0.5;
    const playerFocusY = this.body.y + PLAYER_HEIGHT * 0.5;
    const focusX =
      macroBlend > 0.002
        ? playerFocusX + (this.macroAnchorWorldX - playerFocusX) * macroBlend
        : playerFocusX;
    const focusY =
      macroBlend > 0.002
        ? playerFocusY + (this.macroAnchorWorldY - playerFocusY) * macroBlend
        : playerFocusY;
    const focusAnchorY = 0.54 + (0.44 - 0.54) * macroBlend;
    const targetCamX = Math.max(0, Math.min(maxCamX, focusX - viewW * 0.5));
    const targetCamY = Math.max(0, Math.min(maxCamY, focusY - viewH * focusAnchorY));
    const camRate = macroBlend > 0.01 ? 12.0 : 7.5;
    const damp = 1 - Math.exp(-camRate * dt);
    this.camX += (targetCamX - this.camX) * damp;
    this.camY += (targetCamY - this.camY) * damp;

    const ptx = Math.floor((this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE);
    const pty = Math.floor((this.body.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE);
    if (ptx !== this.lastCoordTx || pty !== this.lastCoordTy) {
      this.lastCoordTx = ptx;
      this.lastCoordTy = pty;
      this.callbacks.onCoordsChange?.(ptx, pty);
    }

    const rDamp = 1 - Math.exp(-16 * dt);
    for (const rp of this.remotePlayers.values()) {
      rp.renderX += (rp.x - rp.renderX) * rDamp;
      rp.renderY += (rp.y - rp.renderY) * rDamp;
    }

    // Step active fishing catch pull & water-leap animations + trigger HUD modal morph handoff
    if (this.catchRevealAnims.size > 0) {
      for (const [pid, anim] of this.catchRevealAnims.entries()) {
        anim.elapsedSec += dt;
        anim.trailAccumSec += dt;
        if (anim.elapsedSec < anim.handoffAtSec && anim.trailAccumSec >= 0.045) {
          anim.trailAccumSec = 0;
          const flyT = Math.min(1, anim.elapsedSec / anim.handoffAtSec);
          const easeT = 1 - Math.pow(1 - flyT, 3);
          const fx = anim.startWorldX + (anim.apexWorldX - anim.startWorldX) * easeT;
          const fy =
            anim.startWorldY +
            (anim.apexWorldY - anim.startWorldY) * easeT -
            Math.sin(flyT * Math.PI) * 58;
          this.spawnSparks(fx, fy, 2, flyT > 0.5 ? '#fde047' : '#bae6fd');
        }
        if (!anim.handoffTriggered && anim.elapsedSec >= anim.handoffAtSec) {
          anim.handoffTriggered = true;
          this.spawnRing(anim.apexWorldX, anim.apexWorldY, 32, '#fde047', 0.34);
          this.spawnSparks(anim.apexWorldX, anim.apexWorldY, 8, '#fde047');
          const rect = this.canvas.getBoundingClientRect();
          const curScale = this.getEffectiveViewScale();
          const screenX = rect.left + (anim.apexWorldX - this.camX) * curScale;
          const screenY = rect.top + (anim.apexWorldY - this.camY) * curScale;
          anim.onHandoff?.(screenX, screenY);
        }
        if (anim.elapsedSec >= anim.durationSec) {
          this.catchRevealAnims.delete(pid);
          if (pid === this.localPlayerId) {
            this.macroHoldRevealActive = false;
            this.hadMacroZoomForCurrentCast = false;
          }
        }
      }
    }

    // Step active fishing escape swim-away animations + fire failed-catch callback immediately upon disappearance
    if (this.escapeRevealAnims.size > 0) {
      for (const [pid, anim] of this.escapeRevealAnims.entries()) {
        anim.elapsedSec += dt;
        anim.trailAccumSec += dt;
        const t = Math.min(1, anim.elapsedSec / anim.durationSec);
        if (anim.trailAccumSec >= 0.055 && t < 0.88) {
          anim.trailAccumSec = 0;
          const easeOut = 1 - Math.pow(1 - t, 2.2);
          const fx = anim.startWorldX + anim.dirX * easeOut * 112;
          const fy = anim.startWorldY + easeOut * 28 + Math.sin(t * Math.PI * 3) * 5;
          this.spawnSparks(fx, fy, 2, '#bae6fd');
        }
        if (anim.elapsedSec >= anim.durationSec) {
          this.escapeRevealAnims.delete(pid);
          if (pid === this.localPlayerId) {
            this.macroHoldRevealActive = false;
            this.hadMacroZoomForCurrentCast = false;
          }
          if (!anim.completed) {
            anim.completed = true;
            anim.onComplete?.();
          }
        }
      }
    }

    // Direct walk-over / body-touch drop collection (instantaneous per-drop touch pickup)
    const wallNow = Date.now();
    const curX = Math.round(this.body.x * 10) / 10;
    const curY = Math.round(this.body.y * 10) / 10;
    for (const drop of this.drops.values()) {
      if (
        drop.droppedByPlayerId &&
        drop.droppedByPlayerId === this.localPlayerId &&
        drop.pickupUnlockAt &&
        wallNow < drop.pickupUnlockAt
      ) {
        continue;
      }
      const retryAt = this.pickupRetryAt.get(drop.id) ?? 0;
      if (nowMs >= retryAt && isPlayerTouchingDrop(this.body, drop)) {
        this.pickupRetryAt.set(drop.id, nowMs + 120);
        this.callbacks.onPickupDrop?.(drop.id, curX, curY);
      }
    }

    const elapsedSinceSync = nowMs - this.lastSyncSent;
    if (elapsedSinceSync > 50) {
      const rx = Math.round(this.body.x * 10) / 10;
      const ry = Math.round(this.body.y * 10) / 10;
      const rvx = Math.round(this.body.vx);
      const rvy = Math.round(this.body.vy);
      const punching = this.punchAnimTimer > 0;
      const placing = this.placeAnimTimer > 0;
      const moveSig = `${rx}|${ry}|${rvx}|${rvy}|${this.body.facing}|${this.body.grounded ? 1 : 0}|${punching ? 1 : 0}|${placing ? 1 : 0}`;
      // Skip redundant network packets when completely stationary; send keepalive at most every 2.5s
      if (moveSig !== this.lastSentMoveSig || elapsedSinceSync > 2500) {
        this.lastSyncSent = nowMs;
        this.lastSentMoveSig = moveSig;
        this.callbacks.onMoveSync?.({
          x: rx,
          y: ry,
          vx: rvx,
          vy: rvy,
          facing: this.body.facing,
          grounded: this.body.grounded,
          punching,
          placing,
        });
      }
    }
  }

  private render(nowMs: number) {
    const liveDpr = Math.min(3, Math.max(1, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
    if (liveDpr !== this.dpr) {
      this.handleResize();
    }

    const ctx = this.ctx;
    const w = this.cssWidth;
    const h = this.cssHeight;
    const viewScale = this.getEffectiveViewScale();
    const viewW = w / viewScale;
    const viewH = h / viewScale;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    const shakeAmp = this.shakeTrauma * this.shakeTrauma * 6;
    const shakeX = shakeAmp > 0.1 ? (Math.random() * 2 - 1) * shakeAmp : 0;
    const shakeY = shakeAmp > 0.1 ? (Math.random() * 2 - 1) * shakeAmp : 0;

    const snapScale = this.dpr * viewScale;
    const cx = Math.round((this.camX + shakeX) * snapScale) / snapScale;
    const cy = Math.round((this.camY + shakeY) * snapScale) / snapScale;

    const wallNowMs = Date.now();
    this.wrenchIconTargets = [];

    if (this.mode === 'title') {
      drawTitleStarryNightBackdrop(ctx, w, h, nowMs);
      return;
    }

    // 1. Custom World Scenery Modulator Theme OR Biome-Aware Pixel-Art Sky & Multi-Layer Parallax Backdrop
    const family = this.world.worldFamily ?? 'temperate';
    const customScenery = this.world.sceneryTheme ?? 'baseline';
    if (this.world.name === 'NEXUS') {
      drawNexusHyperspaceBackdrop(ctx, w, h, nowMs);
    } else if (customScenery !== 'baseline') {
      drawSceneryThemeBackdrop(ctx, w, h, nowMs, customScenery, cx, cy);
    } else {
      drawBaselineBiomeBackdrop(
        ctx,
        w,
        h,
        nowMs,
        family,
        this.world.worldKind ?? 'standard',
        cx,
        cy
      );
    }

    // Upscaled crisp nearest-neighbor world pass
    ctx.save();
    ctx.scale(viewScale, viewScale);
    ctx.imageSmoothingEnabled = false;

    // 3. Dirty-chunk terrain cache (16×16 tiles per offscreen canvas, atlas-backed)
    const minVisibleTx = Math.max(0, Math.floor(cx / TILE_SIZE));
    const maxVisibleTx = Math.min(worldWidth(this.world) - 1, Math.ceil((cx + viewW) / TILE_SIZE));
    const minVisibleTy = Math.max(0, Math.floor(cy / TILE_SIZE));
    const maxVisibleTy = Math.min(worldHeight(this.world) - 1, Math.ceil((cy + viewH) / TILE_SIZE));
    this.terrainChunks.renderVisibleChunks(
      ctx,
      worldWidth(this.world),
      worldHeight(this.world),
      minVisibleTx,
      maxVisibleTx,
      minVisibleTy,
      maxVisibleTy,
      cx,
      cy,
      (chunkCtx, tx, ty, localX, localY) => {
        this.paintTileToContext(chunkCtx, tx, ty, localX, localY);
      }
    );

    // 3a. Share Locks retired

    // 3b. Water & Acid fluid blocks render on the frontmost world layer (after players) so players pass behind translucent water
    const ww = worldWidth(this.world);
    const wh = worldHeight(this.world);
    const tx0 = Math.max(0, Math.floor(cx / TILE_SIZE));
    const tx1 = Math.min(ww - 1, Math.ceil((cx + viewW) / TILE_SIZE));
    const ty0 = Math.max(0, Math.floor(cy / TILE_SIZE));
    const ty1 = Math.min(wh - 1, Math.ceil((cy + viewH) / TILE_SIZE));

    // 3c. Per-tile impact hit flash / squash & placement spring-pop animations
    for (const [key, anim] of this.tileAnims.entries()) {
      const elapsed = nowMs - anim.startedAt;
      if (elapsed >= anim.durationMs) {
        this.tileAnims.delete(key);
        continue;
      }
      const t = Math.max(0, Math.min(1, elapsed / anim.durationMs));
      const [atxStr, atyStr] = key.split(',');
      const sx = Number(atxStr) * TILE_SIZE - cx;
      const sy = Number(atyStr) * TILE_SIZE - cy;
      if (sx + TILE_SIZE < 0 || sy + TILE_SIZE < 0 || sx > viewW || sy > viewH) continue;

      const animSprite = isEnhancedGeneratorItem(anim.itemId)
        ? (getEnhancedGeneratorCanvas(anim.itemId, 240) ?? getTileSprite(anim.itemId))
        : getTileSprite(anim.itemId);
      const useHighDpiAnim = isEnhancedGeneratorItem(anim.itemId);

      if (anim.kind === 'hit') {
        const recoil = Math.sin(t * Math.PI) * 3.5;
        const dx = anim.dirX * recoil;
        const dy = anim.dirY * recoil * 0.6;
        const flashAlpha = (1 - t) * 0.42;
        ctx.save();
        if (useHighDpiAnim) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
        }
        ctx.translate(sx + dx, sy + dy);
        ctx.drawImage(animSprite, 0, 0, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        ctx.restore();
      } else {
        // Elastic pop from 1.24 -> 0.96 -> 1.0
        const spring = 1 + Math.sin(t * Math.PI) * (1 - t) * 0.28;
        const flashAlpha = (1 - t) * 0.35;
        ctx.save();
        if (useHighDpiAnim) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
        }
        ctx.translate(sx + TILE_SIZE * 0.5, sy + TILE_SIZE * 0.5);
        ctx.scale(spring, 2 - spring * 0.95);
        ctx.drawImage(animSprite, -TILE_SIZE * 0.5, -TILE_SIZE * 0.5, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = `rgba(255, 250, 224, ${flashAlpha})`;
        ctx.fillRect(-TILE_SIZE * 0.5, -TILE_SIZE * 0.5, TILE_SIZE, TILE_SIZE);
        ctx.restore();
      }
    }

    // 4. Dynamic planted trees, machine status cues, vending machine stock & damage cracks
    for (const key in this.world.plants) {
      const plant = this.world.plants[key];
      const sx = plant.x * TILE_SIZE - cx;
      const sy = plant.y * TILE_SIZE - cy;
      if (sx >= -TILE_SIZE && sx <= viewW && sy >= -TILE_SIZE && sy <= viewH) {
        this.drawPlantedTree(ctx, plant, sx, sy, nowMs, wallNowMs);
        if (wallNowMs >= plant.maturityAt && Math.random() < 0.03) {
          this.spawnPlus(plant.x * TILE_SIZE + TILE_SIZE * 0.5, plant.y * TILE_SIZE + 12, '#b8f58c');
        }
      }
    }

    if (this.world.furnaces) {
      for (const f of Object.values(this.world.furnaces)) {
        const sx = f.x * TILE_SIZE - cx;
        const sy = f.y * TILE_SIZE - cy;
        if (sx >= -TILE_SIZE && sx <= viewW && sy >= -TILE_SIZE && sy <= viewH) {
          if (f.recipeId || f.readyOutputItemId > 0) {
            const pulse = 0.55 + 0.35 * Math.sin(nowMs * 0.01);
            ctx.fillStyle = f.readyOutputItemId > 0
              ? `rgba(130, 224, 104, ${pulse})`
              : `rgba(255, 138, 48, ${pulse})`;
            ctx.fillRect(sx + 16, sy + 24, 16, 12);
          }
        }
      }
    }

    if (this.world.oreCrushers) {
      for (const c of Object.values(this.world.oreCrushers)) {
        const sx = c.x * TILE_SIZE - cx;
        const sy = c.y * TILE_SIZE - cy;
        if (sx >= -TILE_SIZE && sx <= viewW && sy >= -TILE_SIZE && sy <= viewH) {
          if (c.recipeId || c.readyOutputItemId > 0) {
            const pulse = 0.55 + 0.35 * Math.sin(nowMs * 0.012);
            ctx.fillStyle = c.readyOutputItemId > 0
              ? `rgba(130, 224, 104, ${pulse})`
              : `rgba(56, 189, 248, ${pulse})`;
            ctx.fillRect(sx + 14, sy + 18, 20, 12);
          }
        }
      }
    }

    if (this.world.bfgCollectors) {
      for (const bfg of Object.values(this.world.bfgCollectors)) {
        if (!bfg.active) continue;
        const sx = bfg.x * TILE_SIZE - cx;
        const sy = bfg.y * TILE_SIZE - cy;
        if (sx >= -TILE_SIZE && sx <= viewW && sy >= -TILE_SIZE && sy <= viewH) {
          const pulse = 0.5 + 0.35 * Math.sin(nowMs * 0.008);
          ctx.fillStyle = `rgba(56, 232, 216, ${pulse})`;
          ctx.fillRect(sx + 18, sy + 12, 12, 12);
        }
      }
    }

    if (this.world.vendingMachines) {
      for (const key in this.world.vendingMachines) {
        const vm = this.world.vendingMachines[key];
        if (vm.stockItemId > 0 && vm.stockQty > 0) {
          const sx = vm.x * TILE_SIZE - cx;
          const sy = vm.y * TILE_SIZE - cy;
          if (sx >= -TILE_SIZE && sx <= viewW && sy >= -TILE_SIZE && sy <= viewH) {
            ctx.drawImage(getTileSprite(vm.stockItemId), sx + 10, sy + 9, 18, 18);
          }
        }
      }
    }

    for (const [key, crack] of this.cracks.entries()) {
      if (nowMs >= crack.expiresAt) {
        this.cracks.delete(key);
        continue;
      }
      const [txStr, tyStr] = key.split(',');
      let sx = Number(txStr) * TILE_SIZE - cx;
      let sy = Number(tyStr) * TILE_SIZE - cy;
      const anim = this.tileAnims.get(key);
      if (anim && anim.kind === 'hit') {
        const t = Math.min(1, (nowMs - anim.startedAt) / anim.durationMs);
        const kick = Math.sin(t * Math.PI) * 2.2;
        sx += anim.dirX * kick;
        sy += anim.dirY * kick;
      }
      const stage = Math.max(
        1,
        Math.min(CRACK_STAGE_COUNT, Math.ceil((crack.hits / Math.max(1, crack.maxHits)) * CRACK_STAGE_COUNT))
      );
      ctx.drawImage(getCrackOverlay(stage), sx, sy, TILE_SIZE, TILE_SIZE);
    }

    const queuedEntityTags: Array<{ name: string; screenX: number; screenY: number }> = [];
    const queuedPlayerTags: Array<{
      playerId: string;
      name: string;
      role: 'player' | 'admin';
      access: 'owner' | 'shared' | 'guest';
      screenX: number;
      screenY: number;
      isRemote: boolean;
      worldDistSq: number;
    }> = [];

    // Player tile coordinates for strict on-top / adjacent entity nameplate checks
    const pTileX = Math.floor((this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE);
    const pTileY = Math.floor((this.body.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE);
    const pFeetY = Math.floor((this.body.y + PLAYER_HEIGHT - 4) / TILE_SIZE);

    // 5b. 3×2 Market Stands, 3×3 Rift Gate Terminal NPC, 1×2 Pixobyte Digichange & WorldCore
    //     No passive pulsing borders; entity message tags appear ONLY when standing right on top of (or adjacent to solid) entity.
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = Math.max(0, tx0 - 2); tx <= Math.min(ww - 1, tx1 + 2); tx++) {
        const tileIdx = ty * ww + tx;
        const fgId = this.world.fg[tileIdx];
        const bgId = this.world.bg[tileIdx];

        if (
          bgId === ITEM_IDS.PIXOBYTE_DIGICHANGE &&
          (ty + 1 >= wh || this.world.bg[(ty + 1) * ww + tx] !== ITEM_IDS.PIXOBYTE_DIGICHANGE)
        ) {
          const termSprite = getPixobyteDigichangeSprite();
          const termX = tx * TILE_SIZE - cx;
          const termY = (ty - 1) * TILE_SIZE - cy;
          const termW = TILE_SIZE;
          const termH = TILE_SIZE * 2;
          ctx.drawImage(termSprite, termX, termY, termW, termH);

          const onDigichange =
            pTileX === tx &&
            ((pTileY >= ty - 1 && pTileY <= ty) || (pFeetY >= ty - 1 && pFeetY <= ty));
          if (onDigichange) {
            queuedEntityTags.push({
              name: 'PIXOBYTE DIGICHANGE · BYTOMERGE (WRENCH)',
              screenX: (termX + termW * 0.5) * viewScale,
              screenY: (termY - 4) * viewScale,
            });
          }
        }

        if (fgId === ITEM_IDS.LANDLORD_NPC || fgId === ITEM_IDS.GREENS_VENDOR_NPC) {
          const isLandlord = fgId === ITEM_IDS.LANDLORD_NPC;
          const standSprite = getMarketStandSprite(isLandlord ? 'landlord' : 'greens_vendor');
          const standX = Math.round((tx - 1) * TILE_SIZE - cx);
          const standY = Math.round((ty - 1) * TILE_SIZE - cy);
          const standW = TILE_SIZE * 3;
          const standH = TILE_SIZE * 2;

          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(standSprite, standX, standY, standW, standH);
          ctx.restore();

          // Subtle live ambient lantern glow halos + Landlord WorldCore crystal shimmer
          const lanternPulse = 0.72 + Math.sin(nowMs * 0.0042 + tx * 0.7) * 0.14;
          ctx.save();
          for (const lx of [standX + 31, standX + 149]) {
            const ly = standY + 46;
            const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, 15);
            halo.addColorStop(
              0,
              isLandlord
                ? `rgba(254, 240, 138, ${0.34 * lanternPulse})`
                : `rgba(253, 186, 116, ${0.34 * lanternPulse})`
            );
            halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(lx, ly, 15, 0, Math.PI * 2);
            ctx.fill();
          }
          if (isLandlord) {
            const globePulse = 0.55 + Math.sin(nowMs * 0.0055) * 0.3;
            const gx = standX + 61;
            const gy = standY + 66;
            const globeGlow = ctx.createRadialGradient(gx, gy, 1, gx, gy, 11);
            globeGlow.addColorStop(0, `rgba(125, 211, 252, ${0.42 * globePulse})`);
            globeGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = globeGlow;
            ctx.beginPath();
            ctx.arc(gx, gy, 11, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          if (
            !isLandlord &&
            this.digibitsCoinImg &&
            this.digibitsCoinImg.complete &&
            this.digibitsCoinImg.naturalWidth > 0
          ) {
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(
              this.digibitsCoinImg,
              standX + Math.round(standW * 0.5 - 8),
              standY + 92,
              16,
              16
            );
            ctx.restore();
          }

          const onStand =
            pTileX >= tx - 1 &&
            pTileX <= tx + 1 &&
            ((pTileY >= ty - 1 && pTileY <= ty) || (pFeetY >= ty - 1 && pFeetY <= ty));
          if (onStand) {
            queuedEntityTags.push({
              name: isLandlord
                ? 'LANDLORD · REALM STEWARD'
                : 'FRESH GREENS VENDOR · CROPS & DIGIBITS',
              screenX: (standX + standW * 0.5) * viewScale,
              screenY: (standY - 4) * viewScale,
            });
          }
        }

        if (fgId === ITEM_IDS.RIFT_TERMINAL_NPC) {
          const riftSprite = getRiftTerminalSprite();
          const riftX = (tx - 1) * TILE_SIZE - cx;
          const riftY = (ty - 2) * TILE_SIZE - cy;
          const riftW = TILE_SIZE * 3;
          const riftH = TILE_SIZE * 3;
          ctx.drawImage(riftSprite, riftX, riftY, riftW, riftH);

          // Subtle live holographic pulse inside the circular keyslot & display terminal screen
          const slotCx = riftX + riftW * 0.5;
          const slotCy = riftY + 144;
          const slotPulse = 0.55 + Math.sin(nowMs * 0.005) * 0.35;
          ctx.save();
          ctx.strokeStyle = `rgba(56, 189, 248, ${slotPulse})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(slotCx, slotCy, 11.5, nowMs * 0.002, nowMs * 0.002 + Math.PI * 1.2);
          ctx.stroke();
          // Terminal scanline shimmer
          const scanOffset = ((nowMs * 0.025) % 16);
          ctx.fillStyle = 'rgba(103, 232, 249, 0.25)';
          ctx.fillRect(slotCx - 20, riftY + 104 + scanOffset, 40, 2);
          ctx.restore();

          const onRiftTerminal =
            pTileX >= tx - 1 &&
            pTileX <= tx + 1 &&
            ((pTileY >= ty - 2 && pTileY <= ty) || (pFeetY >= ty - 2 && pFeetY <= ty));
          if (onRiftTerminal) {
            queuedEntityTags.push({
              name: 'RIFT GATE TERMINAL · KEYS & PORTAL',
              screenX: (riftX + riftW * 0.5) * viewScale,
              screenY: (riftY - 4) * viewScale,
            });
          }
        }
      }
    }
    if (this.world.worldLock && this.world.worldLock.lockItemId === ITEM_IDS.WORLD_CORE) {
      const wcx = this.world.worldLock.x;
      const wcy = this.world.worldLock.y;
      const csx = wcx * TILE_SIZE - cx;
      const csy = wcy * TILE_SIZE - cy;
      // Solid block: show WorldCore nameplate ONLY when player is directly on top of or orthogonally adjacent (distance <= 1 tile)
      const coreDist = Math.min(
        Math.abs(pTileX - wcx) + Math.abs(pTileY - wcy),
        Math.abs(pTileX - wcx) + Math.abs(pFeetY - wcy)
      );
      if (coreDist <= 1) {
        queuedEntityTags.push({
          name: isHomeworldV2(this.world)
            ? `HOMEWORLD CORE · LV.${this.world.worldLevel ?? 1} (TAP)`
            : `WORLD CORE · LV.${this.world.worldLevel ?? 1} (TAP)`,
          screenX: (csx + TILE_SIZE * 0.5) * viewScale,
          screenY: (csy - 2) * viewScale,
        });
      }
    }

    // 5b-ii. Homeworld v2 West-Anchored 2x3 Water Reservoir Cistern (x = 8..9, y = 7..9)
    if (isHomeworldV2(this.world)) {
      const rx = HOMEWORLD_RESERVOIR_MIN_X * TILE_SIZE - cx;
      const ry = HOMEWORLD_RESERVOIR_MIN_Y * TILE_SIZE - cy;
      const rw = (HOMEWORLD_RESERVOIR_MAX_X - HOMEWORLD_RESERVOIR_MIN_X + 1) * TILE_SIZE; // 120px
      const rh = (HOMEWORLD_RESERVOIR_MAX_Y - HOMEWORLD_RESERVOIR_MIN_Y + 1) * TILE_SIZE; // 180px
      if (rx + rw >= -20 && rx <= viewW + 20 && ry + rh >= -20 && ry <= viewH + 20) {
        const syncedRes = syncReservoirState(
          this.world.reservoir ?? createDefaultReservoirState(Date.now()),
          Date.now()
        );
        const capSpec = getReservoirCapacitySpec(syncedRes.capacityLevel);
        const fillRatio = capSpec.maxMl > 0 ? Math.max(0, Math.min(1, syncedRes.storedMl / capSpec.maxMl)) : 0;

        ctx.save();
        // Ground shadow plinth on foundation
        ctx.fillStyle = 'rgba(7, 13, 24, 0.45)';
        ctx.fillRect(rx + 6, ry + rh - 6, rw - 12, 8);

        // Reinforced slate-steel pedestal feet
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(rx + 8, ry + rh - 18, rw - 16, 18);
        ctx.fillStyle = '#334155';
        ctx.fillRect(rx + 12, ry + rh - 16, rw - 24, 6);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(rx + 10, ry + rh - 4, rw - 20, 4);

        // Main armored cistern body
        const tankX = rx + 12;
        const tankY = ry + 18;
        const tankW = rw - 24;
        const tankH = rh - 36;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(tankX, tankY, tankW, tankH);
        ctx.fillStyle = '#293548';
        ctx.fillRect(tankX + 4, tankY + 4, tankW - 8, tankH - 8);

        // Domed copper/bronze top cap & intake collector pipe
        ctx.fillStyle = '#92400e';
        ctx.fillRect(tankX + 6, tankY - 8, tankW - 12, 10);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(tankX + 10, tankY - 6, tankW - 20, 4);
        // Overhead copper rainfall condenser spout
        ctx.fillStyle = '#b45309';
        ctx.fillRect(rx + rw * 0.5 - 10, ry + 2, 20, 10);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(rx + rw * 0.5 - 6, ry + 4, 12, 4);

        // Side copper conduit pipe & pressure valve
        ctx.fillStyle = '#78350f';
        ctx.fillRect(tankX - 6, tankY + 20, 6, tankH - 36);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(tankX - 5, tankY + 22, 2, tankH - 40);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(tankX - 9, tankY + 46, 7, 7);
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(tankX - 7, tankY + 48, 3, 3);

        // Large central glass sight window showing real-time stored water
        const glassX = tankX + 12;
        const glassY = tankY + 14;
        const glassW = tankW - 24;
        const glassH = tankH - 28;
        ctx.fillStyle = '#091526';
        ctx.fillRect(glassX, glassY, glassW, glassH);

        // Animated water fill inside sight window
        if (fillRatio > 0) {
          const waterH = Math.max(4, Math.round(glassH * fillRatio));
          const waterY = glassY + glassH - waterH;
          const waterGrad = ctx.createLinearGradient(0, waterY, 0, glassY + glassH);
          waterGrad.addColorStop(0, '#38bdf8');
          waterGrad.addColorStop(0.35, '#0284c7');
          waterGrad.addColorStop(1, '#0c4a6e');
          ctx.fillStyle = waterGrad;
          ctx.fillRect(glassX + 2, waterY, glassW - 4, waterH - 2);

          // Shimmering animated water crest
          const waveShift = Math.sin(nowMs * 0.0045) * 3;
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(glassX + 2, waterY, glassW - 4, 3);
          ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
          ctx.fillRect(
            glassX + 6 + Math.round(waveShift),
            waterY + 4,
            Math.max(10, glassW - 24),
            2
          );

          // Rising micro-bubbles when replenishing (below full)
          if (syncedRes.storedMl < capSpec.maxMl) {
            for (let b = 0; b < 3; b++) {
              const bProg = ((nowMs * 0.00055 + b * 0.37) % 1);
              const bx = glassX + 10 + b * Math.floor((glassW - 24) / 2);
              const by = glassY + glassH - 4 - bProg * Math.max(6, waterH - 8);
              ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
              ctx.fillRect(Math.round(bx), Math.round(by), 3, 3);
            }
          }
        }

        // Glass graduation ticks & specular glare
        ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        for (let g = 1; g <= 3; g++) {
          const gy = glassY + Math.round((glassH * g) / 4);
          ctx.fillRect(glassX + 2, gy, 7, 2);
          ctx.fillRect(glassX + glassW - 9, gy, 7, 2);
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(glassX + 5, glassY + 4, 5, glassH - 8);

        // Reinforced horizontal steel bands & rivets
        ctx.fillStyle = '#475569';
        ctx.fillRect(tankX - 1, tankY + 6, tankW + 2, 5);
        ctx.fillRect(tankX - 1, tankY + tankH - 11, tankW + 2, 5);
        ctx.fillStyle = '#94a3b8';
        for (let r = 0; r < 5; r++) {
          const rvx = tankX + 6 + r * 20;
          ctx.fillRect(rvx, tankY + 7, 3, 3);
          ctx.fillRect(rvx, tankY + tankH - 10, 3, 3);
        }

        // Outer crisp frame stroke
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.strokeRect(tankX, tankY, tankW, tankH);
        ctx.strokeRect(glassX, glassY, glassW, glassH);
        ctx.restore();

        // Proximity nameplate when player is near the Reservoir
        const resDistX =
          pTileX < HOMEWORLD_RESERVOIR_MIN_X
            ? HOMEWORLD_RESERVOIR_MIN_X - pTileX
            : pTileX > HOMEWORLD_RESERVOIR_MAX_X
              ? pTileX - HOMEWORLD_RESERVOIR_MAX_X
              : 0;
        const resDistY =
          pFeetY < HOMEWORLD_RESERVOIR_MIN_Y
            ? HOMEWORLD_RESERVOIR_MIN_Y - pFeetY
            : pFeetY > HOMEWORLD_RESERVOIR_MAX_Y
              ? pFeetY - HOMEWORLD_RESERVOIR_MAX_Y
              : 0;
        if (resDistX + resDistY <= 2) {
          queuedEntityTags.push({
            name: `WATER RESERVOIR · ${formatLitersFromMl(syncedRes.storedMl)}/${formatLitersFromMl(capSpec.maxMl)} L (TAP)`,
            screenX: (rx + rw * 0.5) * viewScale,
            screenY: (ry - 4) * viewScale,
          });
        }
      }
    }

    // 5c. Custom High-DPI Matteragen Engine Generators (Tiers I–V, IDs 551..555)
    // Rendered directly in the live HiDPI world pass from their 240x240 aspect-locked canvases
    // so they bypass 60x60 chunk-cache quantization and stay razor-sharp at every zoom level.
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const fgId = this.world.fg[ty * ww + tx];
        if (!isEnhancedGeneratorItem(fgId)) continue;
        if (this.tileAnims.has(`${tx},${ty}`)) continue;
        const genSprite = getEnhancedGeneratorCanvas(fgId, 240) ?? getTileSprite(fgId);
        ctx.drawImage(genSprite, tx * TILE_SIZE - cx, ty * TILE_SIZE - cy, TILE_SIZE, TILE_SIZE);
      }
    }
    ctx.restore();

    // Bespoke 3-State Matteragen Visuals strictly confined inside the hollow center chamber:
    // 1. Inactive (active === false): clear & completely hollow center
    // 2. In Progress (active !== false && !isReady): beaming particles streaming top-to-bottom strictly inside center chamber
    // 3. Done / Ready (active !== false && isReady): center chamber filled with luminous tier-colored particle matter
    if (this.world.matteragenEngines) {
      const MATTERAGEN_TIER_PALETTES: Record<number, { base: string; bright: string; core: string; glowRgba: string }> = {
        [ITEM_IDS.MATTERAGEN_BOTANICAL]: {
          base: '#10b981',
          bright: '#6ee7b7',
          core: '#ecfdf5',
          glowRgba: 'rgba(16, 185, 129, 0.85)',
        },
        [ITEM_IDS.MATTERAGEN_GEOMINERAL]: {
          base: '#f59e0b',
          bright: '#fcd34d',
          core: '#fefce8',
          glowRgba: 'rgba(245, 158, 11, 0.85)',
        },
        [ITEM_IDS.MATTERAGEN_LUMINESCENT]: {
          base: '#0ea5e9',
          bright: '#67e8f9',
          core: '#e0f2fe',
          glowRgba: 'rgba(14, 165, 233, 0.85)',
        },
        [ITEM_IDS.MATTERAGEN_ARCANE]: {
          base: '#c026d3',
          bright: '#f0abfc',
          core: '#fdf4ff',
          glowRgba: 'rgba(192, 38, 211, 0.85)',
        },
        [ITEM_IDS.MATTERAGEN_COSMIC]: {
          base: '#eab308',
          bright: '#fef08a',
          core: '#ffffff',
          glowRgba: 'rgba(250, 204, 21, 0.88)',
        },
      };

      for (const engine of Object.values(this.world.matteragenEngines)) {
        const esx = engine.x * TILE_SIZE - cx;
        const esy = engine.y * TILE_SIZE - cy;
        if (esx + TILE_SIZE < 0 || esx > viewW || esy + TILE_SIZE < 0 || esy > viewH) continue;

        const providerStatus = getProviderStatus(engine);
        if (providerStatus === 'idle') {
          // Idle state: center chamber stays completely clear and hollow
          continue;
        }

        const palette =
          MATTERAGEN_TIER_PALETTES[engine.typeId] ??
          MATTERAGEN_TIER_PALETTES[ITEM_IDS.MATTERAGEN_BOTANICAL];
        const chamberX = esx + 19;
        const chamberY = esy + 23;
        const chamberW = TILE_SIZE - 38; // 22px
        const chamberH = 17;

        ctx.save();
        ctx.beginPath();
        ctx.rect(chamberX, chamberY, chamberW, chamberH);
        ctx.clip();

        if (providerStatus === 'ready') {
          // Done / Ready State: inner centerpiece filled with dense tier-themed luminous particle matter
          const matterGrad = ctx.createRadialGradient(
            chamberX + chamberW * 0.5,
            chamberY + chamberH * 0.5,
            1,
            chamberX + chamberW * 0.5,
            chamberY + chamberH * 0.5,
            chamberW * 0.72
          );
          matterGrad.addColorStop(0, palette.core);
          matterGrad.addColorStop(0.42, palette.bright);
          matterGrad.addColorStop(0.82, palette.base);
          matterGrad.addColorStop(1, palette.glowRgba);
          ctx.fillStyle = matterGrad;
          ctx.fillRect(chamberX, chamberY, chamberW, chamberH);

          // Swirling dense matter particles packed inside the filled chamber
          for (let p = 0; p < 12; p++) {
            const seed = engine.x * 13 + engine.y * 7 + p * 1.9;
            const px =
              chamberX +
              2 +
              ((Math.sin(nowMs * 0.0028 + seed) * 0.5 + 0.5) * (chamberW - 5));
            const py =
              chamberY +
              2 +
              ((Math.cos(nowMs * 0.0034 + seed * 1.3) * 0.5 + 0.5) * (chamberH - 5));
            ctx.fillStyle = p % 3 === 0 ? palette.core : palette.bright;
            ctx.fillRect(Math.round(px), Math.round(py), p % 2 === 0 ? 3 : 2, p % 2 === 0 ? 3 : 2);
          }
        } else {
          // In Progress State: vertical beaming particles traveling top-to-bottom confined strictly to center area
          const beamPulse = 0.24 + Math.sin(nowMs * 0.007 + engine.x) * 0.1;
          ctx.fillStyle = palette.base;
          ctx.globalAlpha = beamPulse;
          ctx.fillRect(chamberX + 4, chamberY, chamberW - 8, chamberH);
          ctx.globalAlpha = 1;

          // Subtle top & bottom emitter aperture glow bars inside chamber
          ctx.fillStyle = palette.bright;
          ctx.fillRect(chamberX + 3, chamberY, chamberW - 6, 1.5);
          ctx.fillRect(chamberX + 3, chamberY + chamberH - 1.5, chamberW - 6, 1.5);

          // 5 vertical particle streams beaming top -> bottom inside chamber
          for (let s = 0; s < 5; s++) {
            const laneX = chamberX + 3 + s * 4;
            const speed = 0.018 + (s % 3) * 0.006;
            const phase = ((nowMs * speed + engine.x * 5 + s * 3.7) % (chamberH + 5)) - 3;
            const beamLen = s % 2 === 0 ? 5 : 3;
            ctx.fillStyle = palette.base;
            ctx.fillRect(laneX, chamberY + phase, 2, beamLen);
            ctx.fillStyle = palette.core;
            ctx.fillRect(laneX, chamberY + phase + beamLen - 1.5, 2, 1.5);
          }
        }
        ctx.restore();
      }
    }

    // 5d. Bespoke 3-State ATM Machine Screen Visuals (strictly inside ATM screen bezel, no pulsing outer box or banner)
    // 1. Inactive (active === false): crimson/red standby screen
    // 2. In Progress (active !== false && !isReady): animated loading bar & scanline screen
    // 3. Done / Ready (active !== false && isReady): glowing faceted Gem icon integrated inside ATM screen
    if (this.world.atmMachines) {
      for (const atm of Object.values(this.world.atmMachines)) {
        const asx = atm.x * TILE_SIZE - cx;
        const asy = atm.y * TILE_SIZE - cy;
        if (asx + TILE_SIZE < 0 || asx > viewW || asy + TILE_SIZE < 0 || asy > viewH) continue;

        const screenX = asx + 17;
        const screenY = asy + 19;
        const screenW = 26;
        const screenH = 14;
        const atmStatus = getProviderStatus(atm);

        ctx.save();
        ctx.beginPath();
        ctx.rect(screenX, screenY, screenW, screenH);
        ctx.clip();

        if (atmStatus === 'idle') {
          // Idle State: Red themed offline screen
          const redPulse = 0.72 + Math.sin(nowMs * 0.004 + atm.x) * 0.2;
          ctx.fillStyle = '#3b0710';
          ctx.fillRect(screenX, screenY, screenW, screenH);
          ctx.fillStyle = `rgba(220, 38, 38, ${redPulse * 0.55})`;
          ctx.fillRect(screenX + 1, screenY + 1, screenW - 2, screenH - 2);
          // Red standby power-off symbol (vertical bar + broken ring)
          ctx.strokeStyle = '#fca5a5';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(screenX + screenW * 0.5, screenY + screenH * 0.5 + 1, 3.6, -Math.PI * 0.2, Math.PI * 1.2);
          ctx.stroke();
          ctx.fillStyle = '#fecaca';
          ctx.fillRect(screenX + screenW * 0.5 - 0.8, screenY + 3, 1.6, 4.5);
          // Subtle crimson corner ticks
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(screenX + 2, screenY + 2, 2, 1);
          ctx.fillRect(screenX + screenW - 4, screenY + 2, 2, 1);
        } else if (atmStatus === 'ready') {
          // Ready / Done State: Glowing emerald-gold vault screen with faceted Gem icon fit cleanly inside
          const gemPulse = 0.78 + Math.sin(nowMs * 0.006 + atm.x) * 0.22;
          ctx.fillStyle = '#052e22';
          ctx.fillRect(screenX, screenY, screenW, screenH);
          ctx.fillStyle = `rgba(16, 185, 129, ${0.32 * gemPulse})`;
          ctx.fillRect(screenX + 1, screenY + 1, screenW - 2, screenH - 2);

          // Centered faceted Gem icon inside ATM screen
          const gcx = screenX + screenW * 0.5;
          const gcy = screenY + screenH * 0.5;
          ctx.fillStyle = '#090d16';
          ctx.beginPath();
          ctx.moveTo(gcx, gcy - 6);
          ctx.lineTo(gcx + 6.5, gcy - 1.5);
          ctx.lineTo(gcx + 4, gcy + 5.5);
          ctx.lineTo(gcx - 4, gcy + 5.5);
          ctx.lineTo(gcx - 6.5, gcy - 1.5);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.moveTo(gcx, gcy - 4.8);
          ctx.lineTo(gcx + 5, gcy - 1);
          ctx.lineTo(gcx + 3, gcy + 4.3);
          ctx.lineTo(gcx - 3, gcy + 4.3);
          ctx.lineTo(gcx - 5, gcy - 1);
          ctx.closePath();
          ctx.fill();

          // Brilliant top-left gem crown facet & glint
          ctx.fillStyle = '#cffafe';
          ctx.beginPath();
          ctx.moveTo(gcx, gcy - 4.8);
          ctx.lineTo(gcx + 2.5, gcy - 1);
          ctx.lineTo(gcx - 2.5, gcy - 1);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(gcx - 1), Math.round(gcy - 3.5), 2, 1.5);

          // Gold corner ticks inside screen
          ctx.fillStyle = '#facc15';
          ctx.fillRect(screenX + 2, screenY + 2, 2, 1);
          ctx.fillRect(screenX + screenW - 4, screenY + 2, 2, 1);
          ctx.fillRect(screenX + 2, screenY + screenH - 3, 2, 1);
          ctx.fillRect(screenX + screenW - 4, screenY + screenH - 3, 2, 1);
        } else {
          // In Progress State: Animated loading bar + cyan telemetry scanline
          ctx.fillStyle = '#082032';
          ctx.fillRect(screenX, screenY, screenW, screenH);
          const elapsed = Math.max(0, wallNowMs - atm.lastHarvestMs);
          const pct = Math.max(0.08, Math.min(0.98, elapsed / Math.max(1000, atm.intervalMs || ATM_MIN_INTERVAL_MS)));
          const sweepX = ((nowMs * 0.025 + atm.x * 7) % (screenW + 6)) - 3;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.fillRect(screenX + sweepX, screenY, 3, screenH);

          // Segmented loading track inside ATM screen
          const barX = screenX + 3;
          const barY = screenY + 6;
          const barW = screenW - 6;
          const barH = 4;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(barX, barY, barW, barH);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(barX + 1, barY + 1, Math.max(2, Math.round((barW - 2) * pct)), barH - 2);
          // Animated loading dots above bar
          const dotIdx = Math.floor(nowMs / 320) % 3;
          for (let d = 0; d < 3; d++) {
            ctx.fillStyle = d === dotIdx ? '#e0f2fe' : '#0ea5e9';
            ctx.fillRect(screenX + 9 + d * 4, screenY + 2, 2, 2);
          }
        }
        ctx.restore();
      }
    }

    if (this.world.vaultboxes) {
      for (const vb of Object.values(this.world.vaultboxes)) {
        const vsx = vb.x * TILE_SIZE - cx;
        const vsy = vb.y * TILE_SIZE - cy;
        if (vsx + TILE_SIZE < 0 || vsx > viewW || vsy + TILE_SIZE < 0 || vsy > viewH) continue;
        const used = vb.slots.filter(Boolean).length;
        if (used > 0) {
          ctx.font = COSMIC_CANVAS_FONTS.mono(8, 700);
          const tag = `${used}/${VAULTBOX_SLOT_COUNT}`;
          const tw = ctx.measureText(tag).width;
          ctx.fillStyle = 'rgba(9, 14, 23, 0.86)';
          ctx.fillRect(vsx + 2, vsy + 2, tw + 6, 11);
          ctx.fillStyle = '#fde047';
          ctx.fillText(tag, vsx + 5, vsy + 10);
        }
      }
    }

    if (this.world.displayBlocks) {
      for (const db of Object.values(this.world.displayBlocks)) {
        const idx = tileIndexIn(this.world, db.x, db.y);
        if (this.world.fg[idx] !== ITEM_IDS.DISPLAY_BLOCK) continue;
        const dsx = db.x * TILE_SIZE - cx;
        const dsy = db.y * TILE_SIZE - cy;
        if (dsx + TILE_SIZE < 0 || dsx > viewW || dsy + TILE_SIZE < 0 || dsy > viewH) continue;
        if (db.item) {
          const sprite = getTileSprite(db.item.itemId);
          if (sprite) {
            const pad = Math.round(TILE_SIZE * 0.19);
            const innerSize = TILE_SIZE - pad * 2;
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(sprite, dsx + pad, dsy + pad, innerSize, innerSize);
            // Subtle glass front specular glint over displayed item
            ctx.fillStyle = 'rgba(224, 242, 254, 0.18)';
            ctx.fillRect(dsx + 6, dsy + 6, 3, TILE_SIZE - 14);
            ctx.fillRect(dsx + 9, dsy + 6, 12, 2);
            ctx.restore();
          }
        }
      }
    }

    if (this.world.guestbooks) {
      for (const gb of Object.values(this.world.guestbooks)) {
        const idx = tileIndexIn(this.world, gb.x, gb.y);
        if (this.world.bg[idx] !== ITEM_IDS.GUESTBOOK) continue;
        const gsx = gb.x * TILE_SIZE - cx;
        const gsy = gb.y * TILE_SIZE - cy;
        if (gsx + TILE_SIZE < 0 || gsx > viewW || gsy + TILE_SIZE < 0 || gsy > viewH) continue;
        const count = gb.entries?.length ?? 0;
        if (count > 0) {
          ctx.font = COSMIC_CANVAS_FONTS.mono(8, 700);
          const tag = `${count}`;
          const tw = ctx.measureText(tag).width;
          ctx.fillStyle = 'rgba(14, 18, 30, 0.88)';
          ctx.fillRect(gsx + TILE_SIZE - tw - 8, gsy + TILE_SIZE - 13, tw + 6, 11);
          ctx.fillStyle = '#fef08a';
          ctx.fillText(tag, gsx + TILE_SIZE - tw - 5, gsy + TILE_SIZE - 5);
        }
      }
    }

    // Fish Archive renders cleanly without a top-left count overlay badge.

    // Wearable Mannequins: render full-scale static grey Default Player statues on stepped stone pedestals
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const idx = ty * ww + tx;
        if (
          this.world.fg[idx] !== ITEM_IDS.MANNEQUIN &&
          this.world.bg[idx] !== ITEM_IDS.MANNEQUIN
        ) {
          continue;
        }
        const msx = tx * TILE_SIZE - cx;
        const msy = ty * TILE_SIZE - cy;
        if (msx + TILE_SIZE < -30 || msx > viewW + 30 || msy + TILE_SIZE < -40 || msy > viewH + 30) {
          continue;
        }
        const m = this.world.mannequinBlocks?.[`${tx},${ty}`];
        const slots = normalizeMannequinSlots(m?.slots);
        const mannequinEquipped: EquippedWearables = {
          head: slots.head?.itemId,
          face: slots.face?.itemId,
          torso: slots.torso?.itemId,
          back: slots.back?.itemId,
          hand: slots.hand?.itemId,
          legs: slots.legs?.itemId,
          feet: slots.feet?.itemId,
          aura: slots.aura?.itemId,
        };

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        // 1. Stepped stone pedestal base planted flush at the bottom of the tile
        drawMannequinPedestal(
          ctx,
          Math.round(msx + TILE_SIZE * 0.5),
          Math.round(msy + TILE_SIZE),
          46,
          9
        );
        // 2. Motionless stone-grey Default Player statue standing atop the pedestal wearing equipped cosmetics
        const charDrawX = Math.round(msx + TILE_SIZE * 0.5 - PLAYER_LOGICAL_W * 0.5);
        const charDrawY = Math.round(msy + TILE_SIZE - 8 - PLAYER_LOGICAL_H);
        drawModularCharacter(ctx, charDrawX, charDrawY, {
          facing: 1,
          vx: 0,
          vy: 0,
          grounded: true,
          punching: false,
          placing: false,
          shirtColor: '#64748b',
          walkPhase: 0,
          nowMs: 0,
          punchProgress: 0,
          statueGrey: true,
          staticPose: true,
          equipped: mannequinEquipped,
        });
        ctx.restore();
      }
    }

    // 5d-2. Collectible Drops (rendered in front of ATMs, Matteragens, and blocks so drops float on top of machine sprites)
    for (const drop of this.drops.values()) {
      const bob = Math.sin(nowMs * 0.0055 + drop.x * 0.35 + drop.y * 0.2) * 2.8;
      if (drop.isGem) {
        const qty = drop.qty || 1;
        const gemSpec = getGemTierSpec(qty);
        const sz = gemSpec.size;
        const { darkColor, baseColor, lightColor, sparkColor } = gemSpec;

        const half = Math.floor(sz / 2);
        const gx = Math.floor(drop.x - cx - half);
        const gy = Math.floor(drop.y - cy - half + bob);

        // Ground shadow
        ctx.fillStyle = 'rgba(4, 8, 14, 0.40)';
        ctx.fillRect(gx + 1, Math.floor(drop.y - cy + half), sz - 2, 2);

        // Gem silhouette (brilliant octagon/diamond cut)
        ctx.fillStyle = '#090d16';
        ctx.fillRect(gx + 2, gy, sz - 4, sz);
        ctx.fillRect(gx, gy + 2, sz, sz - 4);
        ctx.fillRect(gx + 1, gy + 1, sz - 2, sz - 2);

        // Deep facet shadows (left & bottom)
        ctx.fillStyle = darkColor;
        ctx.fillRect(gx + 1, gy + 2, Math.max(2, Math.floor(sz * 0.28)), sz - 4);
        ctx.fillRect(gx + 2, gy + sz - 2, sz - 4, Math.max(2, Math.floor(sz * 0.28)));

        // Mid base color facets
        ctx.fillStyle = baseColor;
        ctx.fillRect(
          gx + Math.floor(sz * 0.28),
          gy + 1,
          Math.max(2, sz - Math.floor(sz * 0.28) - 2),
          sz - 2
        );

        // Brilliant crown highlight (top right)
        ctx.fillStyle = lightColor;
        ctx.fillRect(
          gx + Math.floor(sz * 0.35),
          gy + 1,
          Math.max(2, Math.floor(sz * 0.42)),
          Math.max(2, Math.floor(sz * 0.42))
        );

        // Sparkling glint (animated)
        const glintPhase = Math.sin(nowMs * 0.008 + drop.x * 1.5) > 0.2;
        if (glintPhase) {
          ctx.fillStyle = sparkColor;
          ctx.fillRect(gx + Math.floor(sz * 0.42), gy + 1, 2, 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(gx + Math.floor(sz * 0.45), gy + 1, 1, 1);
        }
      } else {
        const dropDef = getItemDef(drop.itemId);
        const isSolidFullBlock =
          (dropDef?.category === 'foreground' || dropDef?.category === 'background') &&
          !dropDef?.transparent;

        if (!isSolidFullBlock) {
          // Non-block / non-background / hollow-background items: +20% (24 -> 29px), fishes scale across 5 visual size states
          const iconSize = isFishItem(drop.itemId)
            ? Math.max(16, Math.round(30 * getFishVisualScale(drop.fishSizeTier)))
            : 29;
          const dx = Math.floor(drop.x - cx - iconSize * 0.5);
          const dy = Math.floor(drop.y - cy - iconSize * 0.5 + bob);
          ctx.fillStyle = 'rgba(6, 12, 20, 0.30)';
          ctx.fillRect(dx + 3, Math.floor(drop.y - cy + 12), Math.max(8, iconSize - 6), 3);

          ctx.drawImage(getTileSprite(drop.itemId), dx, dy, iconSize, iconSize);

          if (drop.qty > 1) {
            const label = drop.qty > 999 ? '999+' : String(drop.qty);
            ctx.font = COSMIC_CANVAS_FONTS.mono(8, 700);
            const badgeW = Math.max(12, Math.ceil(ctx.measureText(label).width) + 4);
            const badgeX = dx + iconSize - badgeW + 2;
            const badgeY = dy + iconSize - 9;
            ctx.fillStyle = '#0d1520';
            ctx.fillRect(badgeX - 1, badgeY - 1, badgeW + 2, 10);
            ctx.fillStyle = '#e8f2fa';
            ctx.fillRect(badgeX, badgeY, badgeW, 8);
            ctx.fillStyle = '#142233';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, badgeX + badgeW / 2, badgeY + 4);
            ctx.textAlign = 'start';
            ctx.textBaseline = 'alphabetic';
          }
        } else {
          // Solid full-tile foreground/background blocks: +20% crisp 24x24 block drop
          const blockSize = 24;
          const dx = Math.floor(drop.x - cx - blockSize * 0.5);
          const dy = Math.floor(drop.y - cy - blockSize * 0.5 + bob);
          ctx.fillStyle = 'rgba(6, 12, 20, 0.35)';
          ctx.fillRect(dx + 2, Math.floor(drop.y - cy + 11), blockSize - 4, 3);

          ctx.fillStyle = '#090d16';
          ctx.fillRect(dx, dy, blockSize, blockSize);
          ctx.drawImage(getTileSprite(drop.itemId), dx + 1, dy + 1, blockSize - 2, blockSize - 2);

          if (drop.qty > 1) {
            const label = drop.qty > 999 ? '999+' : String(drop.qty);
            ctx.font = COSMIC_CANVAS_FONTS.mono(8, 700);
            const badgeW = Math.max(12, Math.ceil(ctx.measureText(label).width) + 4);
            const badgeX = dx + blockSize - badgeW + 2;
            const badgeY = dy + blockSize - 9;
            ctx.fillStyle = '#0d1520';
            ctx.fillRect(badgeX - 1, badgeY - 1, badgeW + 2, 10);
            ctx.fillStyle = '#e8f2fa';
            ctx.fillRect(badgeX, badgeY, badgeW, 8);
            ctx.fillStyle = '#142233';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, badgeX + badgeW / 2, badgeY + 4);
            ctx.textAlign = 'start';
            ctx.textBaseline = 'alphabetic';
          }
        }
      }
    }

    // 5e. 1x2 Entrance Portal back vortex (behind players)
    const activePortal = getEntrancePortalAt(this.world, this.world.spawnX, this.world.spawnY);
    if (activePortal) {
      drawEntrancePortalEntity(
        ctx,
        activePortal.anchorX,
        activePortal.topY,
        cx,
        cy,
        nowMs,
        'back',
        this.portalTransition
      );
    }

    // 6. Remote players
    for (const rp of this.remotePlayers.values()) {
      ctx.fillStyle = 'rgba(6, 12, 20, 0.34)';
      ctx.fillRect(Math.round(rp.renderX - cx + 6), Math.round(rp.renderY - cy + PLAYER_HEIGHT - 3), PLAYER_WIDTH - 12, 5);
      const rpCast = this.activeCasts.get(rp.id);
      const rpReveal = this.catchRevealAnims.get(rp.id);
      const rpYankActive = Boolean(rpReveal && rpReveal.elapsedSec < 0.56);
      const rpFishState: 'none' | 'hold' | 'reel' | 'yank' = rpYankActive
        ? 'yank'
        : rpCast
          ? rpCast.biting
            ? 'reel'
            : 'hold'
          : 'none';
      const topY = this.drawCharacter(
        ctx,
        rp.renderX - cx,
        rp.renderY - cy,
        rp.facing,
        rp.vx,
        rp.vy,
        rp.grounded,
        rp.punching,
        Boolean(rp.placing),
        rp.shirtColor,
        nowMs * 0.014,
        nowMs,
        rp.punching ? ((nowMs % 320) / 320) : 0,
        rp.equipped,
        'punch',
        false,
        rpFishState,
        0.5,
        undefined,
        undefined,
        rpReveal ? Math.min(1, rpReveal.elapsedSec / 0.56) : 0
      );
      const rpCenterX = rp.renderX + PLAYER_WIDTH * 0.5;
      const rpCenterY = rp.renderY + PLAYER_HEIGHT * 0.5;
      const lCenterX = this.body.x + PLAYER_WIDTH * 0.5;
      const lCenterY = this.body.y + PLAYER_HEIGHT * 0.5;
      queuedPlayerTags.push({
        playerId: rp.id,
        name: rp.name,
        role: rp.role === 'admin' ? 'admin' : 'player',
        access: this.getPlayerWorldAccess(rp.id),
        screenX: (rpCenterX - cx) * viewScale,
        screenY: topY * viewScale,
        isRemote: true,
        worldDistSq: (rpCenterX - lCenterX) ** 2 + (rpCenterY - lCenterY) ** 2,
      });
    }

    // 7. Local player, nearby Sign banner & targeting reticle (3-block reach check)
    const queuedSignBanners: Array<{ text: string; screenX: number; screenY: number }> = [];
    if ((this.mode as string) !== 'title') {
      ctx.fillStyle = 'rgba(6, 12, 20, 0.36)';
      ctx.fillRect(
        Math.round(this.body.x - cx + 6),
        Math.round(this.body.y - cy + PLAYER_HEIGHT - 3),
        PLAYER_WIDTH - 12,
        5
      );
      const punchProgress =
        this.punchAnimTimer > 0
          ? Math.max(0, Math.min(1, 1 - this.punchAnimTimer / PUNCH_ANIM_DURATION))
          : 0;
      const placeProgress =
        this.placeAnimTimer > 0
          ? Math.max(0, Math.min(1, 1 - this.placeAnimTimer / PLACE_ANIM_DURATION))
          : 0;
      const selDef = getItemDef(this.selectedItemId);
      const actionKind: 'punch' | 'mine' =
        selDef?.toolKind === 'pickaxe' ||
        selDef?.toolKind === 'hoe' ||
        this.selectedItemId === ITEM_IDS.WRENCH
          ? 'mine'
          : 'punch';
      const localCast = this.activeCasts.get(this.localPlayerId);
      const localReveal = this.catchRevealAnims.get(this.localPlayerId);
      const localYankActive = Boolean(localReveal && localReveal.elapsedSec < 0.56);
      const localFishState: 'none' | 'hold' | 'reel' | 'yank' = localYankActive
        ? 'yank'
        : localCast
          ? this.localFishingPhase === 'REELING' ||
            this.localFishingPhase === 'DAZE_REELER' ||
            this.localFishingPhase === 'LAND_READY' ||
            localCast.biting
            ? 'reel'
            : 'hold'
          : 'none';
      const ptState = this.portalTransition;
      let portalVisualOffsetX = 0;
      let portalVisualScale = 1;
      let portalVisualAlpha = 1;
      if (ptState) {
        if (ptState.kind === 'leave') {
          const env = Math.max(0, Math.min(1, (ptState.progress - 0.35) / 0.65));
          portalVisualScale = 1 - env * 0.28;
          portalVisualAlpha = Math.max(0.08, 1 - env * 0.92);
        } else {
          const emerge = Math.max(0, Math.min(1, (ptState.progress - 0.18) / 0.56));
          const easeOut = 1 - (1 - emerge) * (1 - emerge);
          portalVisualOffsetX = (easeOut - 0.15) * 14 * this.body.facing;
          portalVisualScale = 0.78 + 0.22 * easeOut;
          portalVisualAlpha = Math.min(1, 0.25 + emerge * 0.75);
        }
      }

      ctx.save();
      if (portalVisualAlpha < 0.99 || Math.abs(portalVisualScale - 1) > 0.005) {
        const pCenterX = this.body.x + portalVisualOffsetX - cx + PLAYER_WIDTH * 0.5;
        const pCenterY = this.body.y - cy + PLAYER_HEIGHT * 0.5;
        ctx.globalAlpha = portalVisualAlpha;
        ctx.translate(pCenterX, pCenterY);
        ctx.scale(portalVisualScale, portalVisualScale);
        ctx.translate(-pCenterX, -pCenterY);
      }
      const localTopY = this.drawCharacter(
        ctx,
        this.body.x + portalVisualOffsetX - cx,
        this.body.y - cy,
        this.body.facing,
        this.body.vx,
        this.body.vy,
        this.body.grounded,
        this.punchAnimTimer > 0,
        this.placeAnimTimer > 0,
        this.localShirtColor,
        this.body.walkDistance * 0.165,
        nowMs,
        punchProgress,
        this.localEquipped,
        actionKind,
        this.landAnimTimer > 0,
        localFishState,
        placeProgress,
        this.actionAimX,
        this.actionAimY,
        localReveal ? Math.min(1, localReveal.elapsedSec / 0.56) : 0
      );
      ctx.restore();

      if (activePortal) {
        drawEntrancePortalEntity(
          ctx,
          activePortal.anchorX,
          activePortal.topY,
          cx,
          cy,
          nowMs,
          'front',
          this.portalTransition
        );
      }

      // 7a. Front-Layer Passable Translucent Water (Shallow, Ocean, Darkdepth) & Acid Blocks (rendered in front of players with 8-neighbor & 4-corner seamless merging)
      const getFluidKindAt = (qtx: number, qty: number): 0 | 1 | 2 | 3 | 4 => {
        if (qtx < 0 || qtx >= ww || qty < 0 || qty >= wh) return 0;
        const qIdx = qty * ww + qtx;
        const qFg = this.world.fg[qIdx];
        if (qFg === ITEM_IDS.WATER_SOURCE) return 1;
        if (qFg === ITEM_IDS.ACID_SOURCE) return 2;
        if (qFg === ITEM_IDS.OCEAN_WATER) return 3;
        if (qFg === ITEM_IDS.DARKDEPTH_WATER) return 4;
        const qTyp = this.world.fluidType?.[qIdx] ?? 0;
        const qLvl = this.world.fluidLevel?.[qIdx] ?? 0;
        if (qLvl > 0 && (qTyp === 1 || qTyp === 2 || qTyp === 3 || qTyp === 4)) {
          return qTyp as 1 | 2 | 3 | 4;
        }
        return 0;
      };

      ctx.save();
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const fTyp = getFluidKindAt(tx, ty);
          if (fTyp === 0) continue;

          const fx = Math.round(tx * TILE_SIZE - cx);
          const fy = Math.round(ty * TILE_SIZE - cy);
          const isAcid = fTyp === 2;
          const isOcean = fTyp === 3;
          const isDarkdepth = fTyp === 4;

          const joinN = getFluidKindAt(tx, ty - 1) === fTyp;
          const joinS = getFluidKindAt(tx, ty + 1) === fTyp;
          const joinW = getFluidKindAt(tx - 1, ty) === fTyp;
          const joinE = getFluidKindAt(tx + 1, ty) === fTyp;
          const joinNW = getFluidKindAt(tx - 1, ty - 1) === fTyp;
          const joinNE = getFluidKindAt(tx + 1, ty - 1) === fTyp;
          const joinSW = getFluidKindAt(tx - 1, ty + 1) === fTyp;
          const joinSE = getFluidKindAt(tx + 1, ty + 1) === fTyp;

          // Full-tile translucent body fill (zero gap across all 4 edges & all 4 corners when merged)
          ctx.fillStyle = isAcid
            ? 'rgba(34, 154, 48, 0.50)'
            : isDarkdepth
              ? 'rgba(17, 24, 68, 0.64)'
              : isOcean
                ? 'rgba(15, 76, 168, 0.54)'
                : 'rgba(14, 132, 212, 0.48)';
          ctx.fillRect(fx, fy, TILE_SIZE, TILE_SIZE);

          // Subsurface depth tint gradient
          ctx.fillStyle = isAcid
            ? 'rgba(20, 108, 34, 0.20)'
            : isDarkdepth
              ? 'rgba(8, 11, 38, 0.32)'
              : isOcean
                ? 'rgba(10, 46, 112, 0.24)'
                : 'rgba(7, 89, 148, 0.20)';
          ctx.fillRect(fx, fy + (joinN ? 0 : 12), TILE_SIZE, joinN ? TILE_SIZE : TILE_SIZE - 12);

          // Continuous animated internal caustics across merged water volume
          const macroBoost = Math.max(
            0,
            Math.min(1, (this.fishingMacroZoomMultiplier - 1.0) / 1.4)
          );
          const waveA = Math.round(Math.sin(nowMs * 0.0035 + tx * 0.8 + ty * 0.6) * 5);
          const waveB = Math.round(Math.cos(nowMs * 0.003 - tx * 0.65 + ty * 0.9) * 5);
          ctx.fillStyle = isAcid
            ? 'rgba(190, 242, 100, 0.24)'
            : isDarkdepth
              ? `rgba(139, 92, 246, ${(0.26 + 0.14 * macroBoost).toFixed(2)})`
              : isOcean
                ? `rgba(96, 165, 250, ${(0.24 + 0.14 * macroBoost).toFixed(2)})`
                : `rgba(186, 230, 253, ${(0.24 + 0.14 * macroBoost).toFixed(2)})`;
          ctx.fillRect(fx + 8 + waveA, fy + 16, 18, 3);
          ctx.fillRect(fx + 32 + waveB, fy + 38, 16, 3);
          ctx.fillStyle = isAcid
            ? 'rgba(236, 252, 203, 0.16)'
            : isDarkdepth
              ? `rgba(56, 189, 248, ${(0.20 + 0.12 * macroBoost).toFixed(2)})`
              : isOcean
                ? `rgba(191, 219, 254, ${(0.18 + 0.12 * macroBoost).toFixed(2)})`
                : `rgba(224, 242, 254, ${(0.16 + 0.12 * macroBoost).toFixed(2)})`;
          ctx.fillRect(fx + 20 - waveB, fy + 27, 14, 2);
          if (!isAcid && macroBoost > 0.1) {
            ctx.fillStyle = `rgba(125, 211, 252, ${(0.16 * macroBoost).toFixed(2)})`;
            ctx.fillRect(fx + 14 + waveB, fy + 9, 10, 2);
            ctx.fillRect(fx + 26 - waveA, fy + 48, 12, 2);
          }

          const rimThickness = 3;
          const outlineColor = isAcid
            ? 'rgba(20, 83, 45, 0.72)'
            : isDarkdepth
              ? 'rgba(15, 23, 42, 0.82)'
              : isOcean
                ? 'rgba(15, 41, 94, 0.74)'
                : 'rgba(12, 74, 110, 0.68)';
          const highlightColor = isAcid
            ? 'rgba(163, 230, 53, 0.68)'
            : isDarkdepth
              ? 'rgba(129, 140, 248, 0.68)'
              : isOcean
                ? 'rgba(96, 165, 250, 0.68)'
                : 'rgba(125, 211, 252, 0.68)';
          const crestColor = isAcid
            ? 'rgba(217, 249, 157, 0.88)'
            : isDarkdepth
              ? 'rgba(196, 181, 253, 0.88)'
              : isOcean
                ? 'rgba(191, 219, 254, 0.88)'
                : 'rgba(224, 242, 254, 0.88)';

          // Top exposed surface wave & meniscus foam (only when not connected to fluid above)
          if (!joinN) {
            const surfWave = Math.round(Math.sin(nowMs * 0.0055 + tx * 0.95) * 1.5);
            const crestY = Math.max(0, surfWave);
            ctx.fillStyle = crestColor;
            ctx.fillRect(fx, fy + crestY, TILE_SIZE, 3);
            ctx.fillStyle = highlightColor;
            ctx.fillRect(fx, fy + crestY + 3, TILE_SIZE, 3);
          }

          // Bottom exposed rim
          if (!joinS) {
            ctx.fillStyle = outlineColor;
            ctx.fillRect(fx, fy + TILE_SIZE - rimThickness, TILE_SIZE, rimThickness);
            ctx.fillStyle = highlightColor;
            ctx.fillRect(fx, fy + TILE_SIZE - rimThickness - 1, TILE_SIZE, 1);
          }

          // Left exposed rim
          if (!joinW) {
            ctx.fillStyle = outlineColor;
            ctx.fillRect(fx, fy, rimThickness, TILE_SIZE);
            ctx.fillStyle = highlightColor;
            ctx.fillRect(fx + rimThickness, fy, 1, TILE_SIZE);
          }

          // Right exposed rim
          if (!joinE) {
            ctx.fillStyle = outlineColor;
            ctx.fillRect(fx + TILE_SIZE - rimThickness, fy, rimThickness, TILE_SIZE);
            ctx.fillStyle = highlightColor;
            ctx.fillRect(fx + TILE_SIZE - rimThickness - 1, fy, 1, TILE_SIZE);
          }

          // Inner concave corner accents ONLY when 2 cardinal neighbors are fluid but the diagonal is NOT fluid.
          // When all 4 tiles around a corner are fluid (joinN && joinW && joinNW), NO corner border is drawn,
          // completely eliminating any corner gap at 4-tile intersections.
          if (joinN && joinW && !joinNW) {
            ctx.fillStyle = outlineColor;
            ctx.fillRect(fx, fy, rimThickness, rimThickness);
            ctx.fillStyle = highlightColor;
            ctx.fillRect(fx + rimThickness, fy + rimThickness, 1, 1);
          }
          if (joinN && joinE && !joinNE) {
            ctx.fillStyle = outlineColor;
            ctx.fillRect(fx + TILE_SIZE - rimThickness, fy, rimThickness, rimThickness);
            ctx.fillStyle = highlightColor;
            ctx.fillRect(fx + TILE_SIZE - rimThickness - 1, fy + rimThickness, 1, 1);
          }
          if (joinS && joinW && !joinSW) {
            ctx.fillStyle = outlineColor;
            ctx.fillRect(fx, fy + TILE_SIZE - rimThickness, rimThickness, rimThickness);
            ctx.fillStyle = highlightColor;
            ctx.fillRect(fx + rimThickness, fy + TILE_SIZE - rimThickness - 1, 1, 1);
          }
          if (joinS && joinE && !joinSE) {
            ctx.fillStyle = outlineColor;
            ctx.fillRect(fx + TILE_SIZE - rimThickness, fy + TILE_SIZE - rimThickness, rimThickness, rimThickness);
            ctx.fillStyle = highlightColor;
            ctx.fillRect(fx + TILE_SIZE - rimThickness - 1, fy + TILE_SIZE - rimThickness - 1, 1, 1);
          }
        }
      }
      ctx.restore();

      queuedPlayerTags.push({
        playerId: this.localPlayerId,
        name: this.localPlayerName,
        role: this.localRole,
        access: this.getPlayerWorldAccess(this.localPlayerId),
        screenX: (this.body.x + portalVisualOffsetX - cx + PLAYER_WIDTH * 0.5) * viewScale,
        screenY: localTopY * viewScale,
        isRemote: false,
        worldDistSq: 0,
      });

      // Signboard display:
      // 1) Static pixel-art directional text labels on NEXUS navigational WOODEN_SIGN & Multi-Way Door blocks
      // 2) Full signboard floating banner ONLY when standing directly on the sign block
      const playerTileX = Math.floor((this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE);
      const playerTileY = Math.floor((this.body.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE);
      if (this.world.signs) {
        for (const key in this.world.signs) {
          const text = this.world.signs[key];
          if (!text) continue;
          const [sxStr, syStr] = key.split(',');
          const stx = Number(sxStr);
          const sty = Number(syStr);

          // Static pixel-art text label rendered directly above NEXUS directional signs
          if (
            this.world.name === 'NEXUS' &&
            (text === '← Fresh Greens' ||
              text === 'Realm Steward →' ||
              text === '↑ Trading Loft' ||
              text === '↑ Global Exchange' ||
              text === '↑ Exchange & Digichange')
          ) {
            const sx = stx * TILE_SIZE - cx;
            const sy = sty * TILE_SIZE - cy;
            if (sx + TILE_SIZE >= -60 && sx <= viewW + 60 && sy + TILE_SIZE >= -30 && sy <= viewH + 30) {
              ctx.font = COSMIC_CANVAS_FONTS.mono(8, 700);
              const tw = Math.ceil(ctx.measureText(text).width);
              const pw = tw + 8;
              const ph = 12;
              const px = Math.round(sx + TILE_SIZE * 0.5 - pw * 0.5);
              const py = Math.round(sy - 10);
              ctx.fillStyle = '#15082e';
              ctx.fillRect(px - 1, py - 1, pw + 2, ph + 2);
              ctx.fillStyle = '#2a1154';
              ctx.fillRect(px, py, pw, ph);
              ctx.fillStyle = '#38bdf8';
              ctx.fillRect(px + 1, py + 1, pw - 2, 1);
              ctx.fillStyle = '#f0f9ff';
              ctx.fillText(text, px + 4, py + 9);
            }
          }

          // Sign banner display range: ONLY when standing on the sign block
          if (playerTileX === stx && playerTileY === sty) {
            queuedSignBanners.push({
              text,
              screenX: (stx * TILE_SIZE - cx + TILE_SIZE * 0.5) * viewScale,
              screenY: (sty * TILE_SIZE - cy) * viewScale,
            });
          }
        }
      }

      // NEXUS Multi-Way Navigational Doorway: show tag ONLY when standing directly on the gateway tile (no passive border)
      if (this.world.name === 'NEXUS') {
        const doorCoords: Array<[number, number]> = [[52, 29]];
        for (const [dtx, dty] of doorCoords) {
          const idx = dty * ww + dtx;
          if (isDoorBlock(this.world.bg[idx]) || isDoorBlock(this.world.fg[idx])) {
            if (playerTileX === dtx && playerTileY === dty) {
              const dsx = dtx * TILE_SIZE - cx;
              const dsy = dty * TILE_SIZE - cy;
              if (dsx + TILE_SIZE >= 0 && dsx <= viewW && dsy + TILE_SIZE >= 0 && dsy <= viewH) {
                queuedEntityTags.push({
                  name: 'NEXUS GATEWAY (TAP)',
                  screenX: (dsx + TILE_SIZE * 0.5) * viewScale,
                  screenY: (dsy - 16) * viewScale,
                });
              }
            }
          }
        }
      }

      // Highlighted 2-block surface water tiles with animated pixel-art fish hook icon
      // Shown ONLY when a Fishing Rod is both worn in Hand AND selected in Slot 1 during IDLE_READY.
      if (this.localFishingPhase === 'IDLE_READY' && this.getActiveWornFishingRodId()) {
        const targets = this.getFishableSurfaceTargets();
        const hover = this.mouseInCanvas ? this.getTargetTileFromCursor() : null;
        const hasBait = Boolean(this.selectedBaitItemId && isBaitItem(this.selectedBaitItemId));
        for (const spot of targets) {
          const isHovered = Boolean(hover && hover.tx === spot.tx && hover.ty === spot.ty);
          const txLeft = Math.round(spot.tx * TILE_SIZE - cx);
          const tyTop = Math.round(spot.ty * TILE_SIZE - cy);
          const lx = txLeft + TILE_SIZE * 0.5;
          const phaseOffset = spot.tx * 0.7 + spot.ty * 0.4;
          const bob = Math.sin(nowMs * 0.0058 + phaseOffset) * 2.4;
          const ly = tyTop + 10 + bob;

          ctx.save();
          const canFishSpot = hasBait && spot.canCastWithRod;
          // Highlighted surface water tile frame
          ctx.fillStyle = canFishSpot
            ? isHovered
              ? 'rgba(56, 189, 248, 0.28)'
              : 'rgba(52, 211, 153, 0.14)'
            : isHovered
              ? 'rgba(248, 113, 113, 0.24)'
              : 'rgba(248, 113, 113, 0.12)';
          ctx.fillRect(txLeft + 1, tyTop + 1, TILE_SIZE - 2, TILE_SIZE - 2);

          ctx.strokeStyle = canFishSpot
            ? isHovered
              ? 'rgba(125, 211, 252, 0.98)'
              : 'rgba(52, 211, 153, 0.78)'
            : 'rgba(248, 113, 113, 0.78)';
          ctx.lineWidth = isHovered ? 2 : 1.3;
          ctx.strokeRect(txLeft + 1.5, tyTop + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);

          // Gentle water surface ripple oval
          ctx.strokeStyle = canFishSpot ? 'rgba(167, 243, 208, 0.75)' : 'rgba(252, 165, 165, 0.65)';
          ctx.lineWidth = 1.1;
          const rippleRx = 7.5 + Math.sin(nowMs * 0.0065 + phaseOffset) * 1.4;
          ctx.beginPath();
          ctx.ellipse(lx, tyTop + TILE_SIZE - 7, rippleRx, 2.6, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Animated metallic pixel-art fish hook icon floating on top of the tile
          const hx = Math.round(lx);
          const hy = Math.round(ly);
          // Dark outline halo for high contrast against sky/water
          ctx.strokeStyle = '#08111f';
          ctx.lineWidth = 4.2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(hx + 2, hy - 6);
          ctx.lineTo(hx + 2, hy + 4);
          ctx.arc(hx - 1.5, hy + 4, 3.5, 0, Math.PI, false);
          ctx.lineTo(hx - 5, hy + 1.5);
          ctx.stroke();

          // Bright metallic hook body (cyan-silver when ready with bait, rose when missing bait or rod tier locked)
          ctx.strokeStyle = canFishSpot ? (isHovered ? '#e0f2fe' : '#a7f3d0') : '#fca5a5';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(hx + 2, hy - 6);
          ctx.lineTo(hx + 2, hy + 4);
          ctx.arc(hx - 1.5, hy + 4, 3.5, 0, Math.PI, false);
          ctx.lineTo(hx - 5, hy + 1.5);
          ctx.stroke();

          // Hook eyelet ring at top & tiny barb spark
          ctx.fillStyle = '#08111f';
          ctx.beginPath();
          ctx.arc(hx + 2, hy - 7.5, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = canFishSpot ? '#38bdf8' : '#f87171';
          ctx.beginPath();
          ctx.arc(hx + 2, hy - 7.5, 1.4, 0, Math.PI * 2);
          ctx.fill();

          // Barb tip highlight
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(hx - 6, hy + 1, 2, 2);

          // Compact water tier indicator when hovered so water tiles remain clean
          if (isHovered) {
            const waterTierLabel =
              spot.waterDepth === 3 ? 'DARKDEPTH' : spot.waterDepth === 2 ? 'OCEAN' : 'SHALLOW';
            const depthText = spot.canCastWithRod ? waterTierLabel : `${waterTierLabel} (LOCKED)`;
            ctx.font = COSMIC_CANVAS_FONTS.mono(9, 700);
            ctx.textAlign = 'center';
            const tw = ctx.measureText(depthText).width + 8;
            ctx.fillStyle = 'rgba(8, 16, 30, 0.90)';
            ctx.fillRect(Math.round(lx - tw * 0.5), Math.round(tyTop - 15), Math.round(tw), 12);
            ctx.fillStyle = canFishSpot ? '#7dd3fc' : '#fca5a5';
            ctx.fillText(depthText, Math.round(lx), Math.round(tyTop - 6));
          }
          ctx.restore();
        }
      }

      // Fishing lines + bobbers + water ripples + bold green STRIKE logo
      for (const cast of this.activeCasts.values()) {
        const isLocal = cast.playerId === this.localPlayerId;
        const isDazed = isLocal && this.localFishingPhase === 'DAZE_REELER';
        const isReeling = isLocal
          ? this.localFishingPhase === 'REELING' ||
            this.localFishingPhase === 'DAZE_REELER' ||
            this.localFishingPhase === 'LAND_READY'
          : Boolean(cast.biting);
        const isStrike = isLocal
          ? this.localFishingPhase === 'STRIKE_WINDOW'
          : Boolean(cast.biting);
        const isFishRun = isLocal && this.localFishingFishRun && !isDazed;

        let rodX = 0;
        let rodY = 0;
        let headX = 0;
        let headY = 0;
        const rodOffX = isReeling ? 24 : 28;
        const rodOffY = isReeling ? 27 : 32;
        if (isLocal) {
          const drawX = Math.round(this.body.x - cx + (PLAYER_WIDTH - PLAYER_LOGICAL_W) * 0.5);
          const drawY = Math.round(this.body.y - cy + PLAYER_HEIGHT - PLAYER_LOGICAL_H);
          const localRig = computeModularPlayerRig(drawX, drawY, {
            facing: this.body.facing,
            vx: this.body.vx,
            vy: this.body.vy,
            grounded: this.body.grounded,
            punching: false,
            placing: false,
            shirtColor: this.localShirtColor,
            walkPhase: this.body.walkDistance * 0.165,
            nowMs,
            punchProgress: 0,
            fishingState: isReeling ? 'reel' : 'hold',
            equipped: this.localEquipped,
          });
          if (localRig.equippedHandTipWorld) {
            rodX = localRig.equippedHandTipWorld.tipX;
            rodY = localRig.equippedHandTipWorld.tipY;
          } else {
            rodX = this.body.x + PLAYER_WIDTH * 0.5 + this.body.facing * rodOffX - cx;
            rodY = this.body.y + rodOffY - cy;
          }
          headX = this.body.x + PLAYER_WIDTH * 0.5 - cx;
          headY = this.body.y - 16 - cy;
        } else {
          const rp = this.remotePlayers.get(cast.playerId);
          if (!rp) continue;
          const drawX = Math.round(rp.renderX - cx + (PLAYER_WIDTH - PLAYER_LOGICAL_W) * 0.5);
          const drawY = Math.round(rp.renderY - cy + PLAYER_HEIGHT - PLAYER_LOGICAL_H);
          const rpRig = computeModularPlayerRig(drawX, drawY, {
            facing: rp.facing,
            vx: rp.vx,
            vy: rp.vy,
            grounded: rp.grounded,
            punching: false,
            placing: false,
            shirtColor: rp.shirtColor,
            walkPhase: nowMs * 0.014,
            nowMs,
            punchProgress: 0,
            fishingState: isReeling ? 'reel' : 'hold',
            equipped: rp.equipped,
          });
          if (rpRig.equippedHandTipWorld) {
            rodX = rpRig.equippedHandTipWorld.tipX;
            rodY = rpRig.equippedHandTipWorld.tipY;
          } else {
            rodX = rp.renderX + PLAYER_WIDTH * 0.5 + rp.facing * rodOffX - cx;
            rodY = rp.renderY + rodOffY - cy;
          }
          headX = rp.renderX + PLAYER_WIDTH * 0.5 - cx;
          headY = rp.renderY - 16 - cy;
        }

        const bobX = cast.bobberTx * TILE_SIZE + TILE_SIZE * 0.5 - cx;
        const splashWave = isStrike || isReeling ? Math.sin(nowMs * 0.042) * 4.5 : Math.sin(nowMs * 0.007) * 2;
        const bobY = cast.bobberTy * TILE_SIZE + TILE_SIZE * 0.44 + splashWave - cy;

        // Animated water surface ripple rings around bobber
        ctx.save();
        const macroBoost = Math.max(
          0,
          Math.min(1, (this.fishingMacroZoomMultiplier - 1.0) / 1.4)
        );
        if (isLocal && macroBoost > 0.05) {
          ctx.fillStyle = `rgba(56, 189, 248, ${(0.18 * macroBoost).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(bobX, bobY + 4, 22, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        const ripplePeriod = isStrike || isReeling ? 520 : 1400;
        const rippleT = (nowMs % ripplePeriod) / ripplePeriod;
        ctx.strokeStyle = isFishRun
          ? `rgba(251, 191, 36, ${Math.max(0, 0.85 - rippleT * 0.85)})`
          : `rgba(186, 230, 253, ${Math.max(0, 0.65 - rippleT * 0.65)})`;
        ctx.lineWidth = isStrike || isReeling ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.ellipse(bobX, bobY + 4, 6 + rippleT * (isStrike || isReeling ? 18 : 10), 2.5 + rippleT * 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (isLocal && macroBoost > 0.08) {
          const rippleT2 = ((nowMs + ripplePeriod * 0.5) % ripplePeriod) / ripplePeriod;
          ctx.strokeStyle = isDazed
            ? `rgba(253, 224, 71, ${Math.max(0, (0.68 - rippleT2 * 0.68) * macroBoost)})`
            : `rgba(125, 211, 252, ${Math.max(0, (0.62 - rippleT2 * 0.62) * macroBoost)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(bobX, bobY + 4, 9 + rippleT2 * 26, 3.2 + rippleT2 * 6.5, 0, 0, Math.PI * 2);
          ctx.stroke();

          drawMacroBobberEncounterFx(ctx, {
            bobX,
            bobY,
            rodX,
            nowMs,
            macroBoost,
            isReeling,
            isDazed,
            isFishRun,
          });
        }

        // Fishing line curve (slack when waiting, taut during reeling, amber pulse on Fish Run)
        ctx.strokeStyle = isFishRun ? '#fbbf24' : isReeling ? '#6ee7b7' : '#e2e8f0';
        ctx.lineWidth = isFishRun ? 2.2 : isReeling ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.moveTo(rodX, rodY);
        const midX = (rodX + bobX) * 0.5;
        const midY = (rodY + bobY) * 0.5 + (isReeling ? 2 : 9);
        ctx.quadraticCurveTo(midX, midY, bobX, bobY);
        ctx.stroke();

        // Bobber floater
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(Math.round(bobX - 5), Math.round(bobY - 5), 10, 10);
        ctx.fillStyle = isStrike ? '#22c55e' : isFishRun ? '#f59e0b' : '#ef4444';
        ctx.fillRect(Math.round(bobX - 3), Math.round(bobY - 3), 6, 4);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(Math.round(bobX - 3), Math.round(bobY + 1), 6, 3);

        // Orbiting golden dizzy stars above bobber when fish is Dazed
        if (isDazed) {
          ctx.save();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(bobX, bobY - 12, 12, 4, 0, 0, Math.PI * 2);
          ctx.stroke();
          for (let s = 0; s < 3; s++) {
            const ang = nowMs * 0.008 + (s * Math.PI * 2) / 3;
            const sx = bobX + Math.cos(ang) * 12;
            const sy = bobY - 12 + Math.sin(ang) * 4;
            ctx.fillStyle = s === 2 ? '#e9d5ff' : '#fef08a';
            ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
          }
          ctx.restore();
        }

        // Bold high-visibility green "STRIKE" logo directly above player's head in STRIKE_WINDOW
        if (isStrike) {
          const pulseScale = 1 + Math.sin(nowMs * 0.025) * 0.08;
          ctx.translate(headX, headY - 10);
          ctx.scale(pulseScale, pulseScale);
          ctx.font = COSMIC_CANVAS_FONTS.display(15, 700);
          ctx.textAlign = 'center';
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#052e16';
          ctx.strokeText('STRIKE!', 0, 0);
          ctx.fillStyle = '#4ade80';
          ctx.fillText('STRIKE!', 0, 0);
        }
        ctx.restore();
      }

      // Escaped Fish Rapid Swim-Away Animation out of the fishing area
      for (const anim of this.escapeRevealAnims.values()) {
        const t = Math.min(1, anim.elapsedSec / anim.durationSec);
        const easeOut = 1 - Math.pow(1 - t, 2.2);
        const worldX = anim.startWorldX + anim.dirX * easeOut * 116;
        const worldY = anim.startWorldY + easeOut * 30 + Math.sin(t * Math.PI * 3.5) * 4;
        const sx = worldX - cx;
        const sy = worldY - cy;
        const alpha = Math.max(0, 1 - Math.pow(t, 1.5));

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(sx, sy);
        if (anim.dirX === -1) {
          ctx.scale(-1, 1);
        }
        // Compact fleeing fish silhouette + wake lines
        ctx.fillStyle = '#0ea5e9';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Rapidly flickering tail fin
        const tailWag = Math.sin(anim.elapsedSec * 42) * 3;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-17, -5 + tailWag);
        ctx.lineTo(-17, 5 + tailWag);
        ctx.closePath();
        ctx.fillStyle = '#7dd3fc';
        ctx.fill();
        ctx.restore();
      }

      // Caught Fish Yank + Parabolic Leap + Glow Morph out of water
      for (const anim of this.catchRevealAnims.values()) {
        const isLocal = anim.playerId === this.localPlayerId;
        const rp = !isLocal ? this.remotePlayers.get(anim.playerId) : null;
        const pX = isLocal ? this.body.x : rp ? rp.renderX : anim.apexWorldX;
        const pY = isLocal ? this.body.y : rp ? rp.renderY : anim.apexWorldY + 24;

        const flyT = Math.min(1, anim.elapsedSec / anim.handoffAtSec);
        const easeT = 1 - Math.pow(1 - flyT, 3);
        const worldX = anim.startWorldX + (anim.apexWorldX - anim.startWorldX) * easeT;
        const arcLift = Math.sin(flyT * Math.PI) * 58;
        const worldY = anim.startWorldY + (anim.apexWorldY - anim.startWorldY) * easeT - arcLift;

        const fishScreenX = worldX - cx;
        const fishScreenY = worldY - cy;

        ctx.save();
        // Snapping fishing line pulled taut back to rod tip during initial yank phase
        if (anim.elapsedSec < 0.34) {
          const lineAlpha = Math.max(0, 1 - anim.elapsedSec / 0.34);
          const rodTipX = pX + PLAYER_WIDTH * 0.5 + anim.facing * 12 - cx;
          const rodTipY = pY - 6 - cy;
          ctx.strokeStyle = `rgba(254, 240, 138, ${lineAlpha * 0.9})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(rodTipX, rodTipY);
          ctx.quadraticCurveTo(
            (rodTipX + fishScreenX) * 0.5,
            (rodTipY + fishScreenY) * 0.5 - 6,
            fishScreenX,
            fishScreenY
          );
          ctx.stroke();
        }

        // Cross-fade into golden-cyan aura during modal morph handoff window
        const postHandoff = anim.elapsedSec > anim.handoffAtSec;
        const fadeOut = postHandoff
          ? Math.max(0, 1 - (anim.elapsedSec - anim.handoffAtSec) / Math.max(0.05, anim.durationSec - anim.handoffAtSec))
          : 1;
        const visualScale = anim.isInstantCatch ? 0.85 : getFishVisualScale(anim.sizeTier);
        const drawSize = 46 * visualScale * (0.85 + 0.35 * easeT) * (postHandoff ? 1 + (1 - fadeOut) * 0.35 : 1);
        const flopAngle =
          flyT < 1
            ? Math.sin(anim.elapsedSec * 22) * 0.28 * (1 - flyT * 0.45) - 0.18 * (1 - flyT)
            : 0;

        // Luminous underwater-to-sky aura behind leaping fish
        ctx.globalAlpha = fadeOut * 0.45;
        ctx.fillStyle = postHandoff ? '#fde047' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(fishScreenX, fishScreenY, drawSize * 0.56, 0, Math.PI * 2);
        ctx.fill();

        // Caught Fish Texture sprite scaled to exact Size Tier
        const fishSprite = getTileSprite(anim.itemId);
        if (fishSprite && fadeOut > 0.02) {
          ctx.globalAlpha = fadeOut;
          ctx.translate(fishScreenX, fishScreenY);
          ctx.rotate(flopAngle);
          if (anim.facing === -1) {
            ctx.scale(-1, 1);
          }
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(fishSprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        }
        ctx.restore();
      }

      // Tool-matched directional swing slash arc when punching/mining/tilling
      if (this.punchAnimTimer > 0) {
        const pt = 1 - Math.max(0, Math.min(1, this.punchAnimTimer / PUNCH_ANIM_DURATION));
        const aimMag = Math.max(1, Math.hypot(this.actionAimX, this.actionAimY));
        const dirX = this.actionAimX / aimMag;
        const dirY = this.actionAimY / aimMag;
        const baseAng = Math.atan2(dirY, dirX);
        const arcCx = this.body.x + PLAYER_WIDTH * 0.5 + dirX * 20 - cx;
        const arcCy = this.body.y + PLAYER_HEIGHT * 0.42 + dirY * 18 - cy;
        const slashProfile = getWornHandToolSlashVfxProfile(
          this.selectedItemId,
          this.localEquipped?.hand
        );
        drawWornHandToolSlashArc({
          ctx,
          arcCx,
          arcCy,
          baseAng,
          progress: pt,
          profile: slashProfile,
        });
      }

      // 7b. World Canvas Interaction Suite: Reach Ring, Brush Trails, Smart Interactable Highlight, Ghost Preview & Reticle
      const activeItemId = this.getEffectiveInteractItemId();
      const activeItemDef = getItemDef(activeItemId);
      const playerCtx = {
        id: this.localPlayerId,
        x: this.body.x,
        y: this.body.y,
        adminWorldEdit: this.adminWorldEdit,
      };
      const reach = this.adminWorldEdit
        ? Math.max(12, this.gameConfig.mechanics.reachTiles)
        : this.gameConfig.mechanics.reachTiles;

      const isBreakPunchTool =
        activeItemId === ITEM_IDS.FIST || activeItemDef?.toolKind === 'pickaxe';
      const isActivelyTargetingPunch =
        this.mouseDown || this.punchStick.active || this.punchAnimTimer > 0;
      const hasAimTarget =
        !this.vaultboxPlacementMode &&
        !this.fishArchivePlacementMode &&
        this.matteragenRelocateSource === null &&
        (isBreakPunchTool
          ? isActivelyTargetingPunch
          : this.mouseInCanvas || this.punchStick.active || this.mouseDown);
      const aimTarget = hasAimTarget
        ? this.punchStick.active
          ? this.getTargetTileFromJoystick()
          : this.getTargetTileFromCursor()
        : null;
      renderWorldInteractionOverlay({
        ctx,
        world: this.world,
        cx,
        cy,
        nowMs,
        bodyX: this.body.x,
        bodyY: this.body.y,
        playerCtx,
        reach,
        adminWorldEdit: this.adminWorldEdit,
        vaultboxPlacementMode: this.vaultboxPlacementMode,
        fishArchivePlacementMode: this.fishArchivePlacementMode,
        reachRingAlpha: this.reachRingAlpha,
        showGhostPreview: this.showGhostPreview,
        activeItemId,
        activeItemDef,
        brushTrails: this.brushTrails,
        currentContextAction: this.currentContextAction,
        aimTarget,
        cracks: this.cracks,
      });

      // Highlight all reachable interactable tiles when Wrench mode is active
      if (activeItemId === ITEM_IDS.WRENCH) {
        const pcx = Math.floor((this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE);
        const pcy = Math.floor((this.body.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE);
        const radiusTiles = Math.ceil(reach) + 1;
        const xStart = Math.max(0, pcx - radiusTiles);
        const xEnd = Math.min(ww - 1, pcx + radiusTiles);
        const yStart = Math.max(0, pcy - radiusTiles);
        const yEnd = Math.min(wh - 1, pcy + radiusTiles);
        const pulse = 0.72 + Math.sin(nowMs * 0.008) * 0.22;

        ctx.save();
        for (let hy = yStart; hy <= yEnd; hy++) {
          for (let hx = xStart; hx <= xEnd; hx++) {
            if (!this.adminWorldEdit && !isWithinReach(playerCtx, hx, hy, reach)) continue;
            const access = this.getTileInteractability(hx, hy);
            if (!access.interactable) continue;
            const rx = hx * TILE_SIZE - cx;
            const ry = hy * TILE_SIZE - cy;
            ctx.fillStyle = access.restricted
              ? COSMIC_AETHER_CANVAS.coralSoft
              : `rgba(56, 189, 248, ${0.15 * pulse})`;
            ctx.fillRect(rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.strokeStyle = access.restricted
              ? COSMIC_AETHER_CANVAS.coral
              : `rgba(56, 189, 248, ${0.9 * pulse})`;
            ctx.lineWidth = 2;
            ctx.strokeRect(rx + 1.5, ry + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
          }
        }
        ctx.restore();
      }

      if (this.vaultboxPlacementMode && this.world.worldLock) {
        const coreX = this.world.worldLock.x;
        const coreY = this.world.worldLock.y;
        const v2 = isHomeworldV2(this.world);
        const yMin = v2 ? ty0 : Math.max(0, coreY - VAULTBOX_PLACEMENT_RADIUS);
        const yMax = v2 ? ty1 : Math.min(wh - 1, coreY + VAULTBOX_PLACEMENT_RADIUS);
        const xMin = v2 ? tx0 : Math.max(0, coreX - VAULTBOX_PLACEMENT_RADIUS);
        const xMax = v2 ? tx1 : Math.min(ww - 1, coreX + VAULTBOX_PLACEMENT_RADIUS);
        const pulse = 0.65 + Math.sin(nowMs * 0.008) * 0.25;
        ctx.save();
        for (let hy = yMin; hy <= yMax; hy++) {
          for (let hx = xMin; hx <= xMax; hx++) {
            if (!canPlaceWorldCoreVaultbox(this.world, hx, hy).ok) continue;
            const rx = hx * TILE_SIZE - cx;
            const ry = hy * TILE_SIZE - cy;
            ctx.fillStyle = `rgba(34, 197, 94, ${0.22 * pulse})`;
            ctx.fillRect(rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.strokeStyle = `rgba(74, 222, 128, ${0.95 * pulse})`;
            ctx.lineWidth = 2;
            ctx.strokeRect(rx + 1.5, ry + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
          }
        }
        ctx.restore();
      }

      if (this.fishArchivePlacementMode && this.world.worldLock) {
        const coreX = this.world.worldLock.x;
        const coreY = this.world.worldLock.y;
        const v2 = isHomeworldV2(this.world);
        const yMin = v2 ? ty0 : Math.max(0, coreY - FISH_ARCHIVE_PLACEMENT_RADIUS);
        const yMax = v2 ? ty1 : Math.min(wh - 1, coreY + FISH_ARCHIVE_PLACEMENT_RADIUS);
        const xMin = v2 ? tx0 : Math.max(0, coreX - FISH_ARCHIVE_PLACEMENT_RADIUS);
        const xMax = v2 ? tx1 : Math.min(ww - 1, coreX + FISH_ARCHIVE_PLACEMENT_RADIUS);
        const pulse = 0.65 + Math.sin(nowMs * 0.008) * 0.25;
        ctx.save();
        for (let hy = yMin; hy <= yMax; hy++) {
          for (let hx = xMin; hx <= xMax; hx++) {
            if (!canPlaceWorldCoreFishArchive(this.world, hx, hy).ok) continue;
            const rx = hx * TILE_SIZE - cx;
            const ry = hy * TILE_SIZE - cy;
            ctx.fillStyle = `rgba(34, 211, 238, ${0.22 * pulse})`;
            ctx.fillRect(rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.strokeStyle = `rgba(103, 232, 249, ${0.95 * pulse})`;
            ctx.lineWidth = 2;
            ctx.strokeRect(rx + 1.5, ry + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
          }
        }
        ctx.restore();
      }

      if (this.matteragenRelocateSource) {
        const src = this.matteragenRelocateSource;
        const v2 = isHomeworldV2(this.world);
        const pulse = 0.65 + Math.sin(nowMs * 0.008) * 0.25;
        ctx.save();
        for (let hy = ty0; hy <= ty1; hy++) {
          for (let hx = tx0; hx <= tx1; hx++) {
            if (hx === src.tx && hy === src.ty) {
              const rx = hx * TILE_SIZE - cx;
              const ry = hy * TILE_SIZE - cy;
              ctx.strokeStyle = '#facc15';
              ctx.lineWidth = 2.5;
              ctx.strokeRect(rx + 1.5, ry + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
              continue;
            }
            if (v2 ? !isInHomeworldBuildArea(this.world, hx, hy) : isWaterReservoirAt(this.world, hx, hy)) {
              continue;
            }
            const idx = tileIndexIn(this.world, hx, hy);
            if (this.world.fg[idx] !== ITEM_IDS.AIR || this.world.plants?.[`${hx},${hy}`]) continue;
            const belowY = hy + 1;
            const belowFg = belowY < wh ? this.world.fg[tileIndexIn(this.world, hx, belowY)] : ITEM_IDS.BEDROCK;
            const belowCol = CATALOG[belowFg]?.collision;
            if (belowFg === ITEM_IDS.AIR || (belowCol !== 'solid' && belowCol !== 'platform')) {
              continue;
            }
            const rx = hx * TILE_SIZE - cx;
            const ry = hy * TILE_SIZE - cy;
            ctx.fillStyle = `rgba(16, 185, 129, ${0.18 * pulse})`;
            ctx.fillRect(rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.strokeStyle = `rgba(52, 211, 153, ${0.9 * pulse})`;
            ctx.lineWidth = 1.8;
            ctx.strokeRect(rx + 1.5, ry + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
          }
        }
        ctx.restore();
      }
    }

    // 8. Pooled multi-shape VFX particles & floating world popups
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const t = 1 - Math.max(0, Math.min(1, p.life / p.maxLife));
      const alpha = Math.max(0, 1 - t);
      const pxScreen = p.x - cx;
      const pyScreen = p.y - cy;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.shape === 'ring') {
        const radius = p.size + (p.endSize - p.size) * (1 - (1 - t) * (1 - t));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, 3 * (1 - t));
        ctx.beginPath();
        ctx.arc(pxScreen, pyScreen, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'shard') {
        const curSize = Math.max(2, p.size + (p.endSize - p.size) * t);
        const half = curSize * 0.5;
        ctx.translate(pxScreen, pyScreen);
        ctx.rotate(p.rot);
        ctx.fillStyle = '#0d1520';
        ctx.fillRect(-half - 1, -half - 1, curSize + 2, curSize + 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(-half, -half, curSize, curSize);
        ctx.fillStyle = p.accentColor;
        ctx.fillRect(-half, -half, Math.max(1, curSize * 0.45), Math.max(1, curSize * 0.45));
      } else if (p.shape === 'plus') {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.floor(pxScreen - 1), Math.floor(pyScreen - 3), 2, 6);
        ctx.fillRect(Math.floor(pxScreen - 3), Math.floor(pyScreen - 1), 6, 2);
      } else if (p.shape === 'dust') {
        const curSize = p.size + (p.endSize - p.size) * t;
        ctx.globalAlpha = alpha * 0.65;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.floor(pxScreen - curSize * 0.5), Math.floor(pyScreen - curSize * 0.5), curSize, curSize);
      } else {
        // spark
        const curSize = Math.max(1.5, p.size * (1 - t * 0.5));
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.floor(pxScreen - curSize * 0.5), Math.floor(pyScreen - curSize * 0.5), curSize, curSize);
        ctx.fillStyle = p.accentColor;
        ctx.fillRect(Math.floor(pxScreen), Math.floor(pyScreen), 1.5, 1.5);
      }
      ctx.restore();
    }

    // Floating combat/gem/harvest world popups
    if (this.popups.length > 0) {
      ctx.save();
      ctx.font = COSMIC_CANVAS_FONTS.display(11, 700);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const pop of this.popups) {
        const alpha = Math.max(0, Math.min(1, pop.life / (pop.maxLife * 0.55)));
        const sx = Math.round(pop.x - cx);
        const sy = Math.round(pop.y - cy);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#090e17';
        ctx.fillText(pop.text, sx + 1, sy + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, sx, sy);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    const macroVignetteT = Math.max(
      0,
      Math.min(1, (this.fishingMacroZoomMultiplier - 1.0) / 1.4)
    );
    if (macroVignetteT > 0.02) {
      ctx.save();
      const vigCenterX = w * 0.5;
      const vigCenterY = h * 0.44;
      const innerR = Math.min(w, h) * 0.28;
      const outerR = Math.hypot(w, h) * 0.62;
      const vig = ctx.createRadialGradient(vigCenterX, vigCenterY, innerR, vigCenterX, vigCenterY, outerR);
      vig.addColorStop(0, 'rgba(4, 12, 26, 0)');
      vig.addColorStop(0.6, `rgba(4, 12, 26, ${(0.12 * macroVignetteT).toFixed(3)})`);
      vig.addColorStop(1, `rgba(4, 12, 26, ${(0.35 * macroVignetteT).toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 9. Crisp HiDPI screen-space nameplates, player title pills, wrench inspect icons & sign banners
    if (
      !this.localMacroEncounterActive &&
      (queuedEntityTags.length > 0 || queuedPlayerTags.length > 0 || queuedSignBanners.length > 0)
    ) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      for (const np of queuedEntityTags) {
        const nameplate = getNameplateCanvas(this.nameplateCache, np.name);
        const nw = nameplate.width / 2;
        const nh = nameplate.height / 2;
        const tagX = Math.round(np.screenX - nw * 0.5);
        const tagY = Math.round(np.screenY - nh - 6);
        ctx.drawImage(nameplate, tagX, tagY, nw, nh);
      }

      const nearbyDistSqMax = (TILE_SIZE * 8.5) ** 2;
      const nameplateZoomScale = viewScale / DEFAULT_VIEW_SCALE;
      for (const pt of queuedPlayerTags) {
        const { canvas: tagCanvas, iconCssHeight } =
          getPlayerTitleCanvas(this.playerTitleCache, pt.name, pt.role === 'admin', pt.access);
        const cw = Math.round((tagCanvas.width / 2) * nameplateZoomScale);
        const ch = Math.round((tagCanvas.height / 2) * nameplateZoomScale);
        const tagX = Math.round(pt.screenX - cw * 0.5);
        const tagY = Math.round(pt.screenY - ch - 7 * nameplateZoomScale);
        ctx.drawImage(tagCanvas, tagX, tagY, cw, ch);

        let topAnchorY = tagY - Math.round(4 * nameplateZoomScale);
        if (!pt.isRemote) {
          const ptx = Math.floor((this.body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE);
          const pty = Math.floor((this.body.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE);
          const feetTy = Math.floor((this.body.y + PLAYER_HEIGHT - 4) / TILE_SIZE);
          const standingPlant =
            this.world.plants[`${ptx},${pty}`] ?? this.world.plants[`${ptx},${feetTy}`];
          if (standingPlant) {
            drawSeedProgressPopup(ctx, standingPlant, pt.screenX, topAnchorY, w);
            topAnchorY -= 34;
          }
          const standingEngine =
            this.world.matteragenEngines?.[`${ptx},${pty}`] ??
            this.world.matteragenEngines?.[`${ptx},${feetTy}`];
          if (standingEngine) {
            drawGeneratorProgressPopup(ctx, standingEngine, pt.screenX, topAnchorY, w);
            topAnchorY -= 34;
          }
          const standingAtm =
            this.world.atmMachines?.[`${ptx},${pty}`] ??
            this.world.atmMachines?.[`${ptx},${feetTy}`];
          if (standingAtm) {
            drawAtmProgressPopup(ctx, standingAtm, pt.screenX, topAnchorY, w);
            topAnchorY -= 34;
          }
          if (this.playerAnnouncements.length > 0) {
            drawPlayerAnnouncements(ctx, this.playerAnnouncements, pt.screenX, topAnchorY, w);
            topAnchorY -= this.playerAnnouncements.length * 23;
          }
        }

        const chatBubble = this.chatBubbles.get(pt.playerId);
        if (chatBubble) {
          if (wallNowMs >= chatBubble.expiresAt) {
            this.chatBubbles.delete(pt.playerId);
          } else {
            const usedH = drawPlayerSpeechCloud(
              ctx,
              chatBubble.text,
              chatBubble.startedAt,
              chatBubble.expiresAt,
              wallNowMs,
              pt.screenX,
              topAnchorY,
              w
            );
            topAnchorY -= usedH + 6;
          }
        }

        if (this.typingPlayers.has(pt.playerId)) {
          drawPlayerTypingIndicator(ctx, nowMs, pt.screenX, topAnchorY, w);
        }

        if (
          pt.isRemote &&
          this.selectedItemId === ITEM_IDS.WRENCH &&
          pt.worldDistSq <= nearbyDistSqMax
        ) {
          const wSize = Math.max(14, Math.round(iconCssHeight * nameplateZoomScale));
          const wx = Math.round(tagX + cw + 4 * nameplateZoomScale);
          const wy = tagY;
          this.drawWrenchBadge(ctx, wx, wy, wSize);
          this.wrenchIconTargets.push({
            playerId: pt.playerId,
            x: wx,
            y: wy,
            w: wSize,
            h: wSize,
          });
        }
      }

      for (const sb of queuedSignBanners) {
        const banner = getSignBannerCanvas(this.nameplateCache, sb.text);
        const bw = banner.width / 2;
        const bh = banner.height / 2;
        const rawBx = Math.round(sb.screenX - bw * 0.5);
        const bx = Math.max(8, Math.min(Math.max(8, w - bw - 8), rawBx));
        const by = Math.max(8, Math.round(sb.screenY - bh - 8));
        ctx.drawImage(banner, bx, by, bw, bh);
      }
      ctx.restore();
    }
  }

  private getPlayerWorldAccess(playerId: string): 'owner' | 'shared' | 'guest' {
    if (this.world.worldLock?.ownerId === playerId) return 'owner';
    if (this.world.worldLock?.editors?.includes(playerId)) return 'shared';
    for (const lock of Object.values(this.world.shareLocks ?? {})) {
      if (lock.access?.[playerId]) return 'shared';
    }
    return 'guest';
  }

  private drawWrenchBadge(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
    ctx.save();
    ctx.fillStyle = COSMIC_AETHER_CANVAS.hullTop;
    ctx.strokeStyle = COSMIC_AETHER_CANVAS.cyan;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2 - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp compact wrench icon
    const s = size * 0.28;
    const cx = x + size / 2;
    const cy = y + size / 2;
    ctx.strokeStyle = COSMIC_AETHER_CANVAS.textPrimary;
    ctx.lineWidth = Math.max(2, size * 0.14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - s, cy + s);
    ctx.lineTo(cx + s * 0.55, cy - s * 0.55);
    ctx.stroke();
    ctx.fillStyle = COSMIC_AETHER_CANVAS.cyan;
    ctx.fillRect(Math.round(cx + s * 0.25), Math.round(cy - s * 0.95), Math.max(3, Math.round(s * 0.8)), Math.max(3, Math.round(s * 0.8)));
    ctx.restore();
  }

  private drawPlantedTree(
    ctx: CanvasRenderingContext2D,
    plant: PlantedTree,
    sx: number,
    sy: number,
    animNowMs: number,
    wallNowMs = Date.now()
  ) {
    const def = getItemDef(plant.seedId);
    const { stage } = getPlantGrowthState(plant, wallNowMs);
    const leafColor = def?.colorPrimary ?? '#4ea84e';
    const shadeLeaf = def?.colorSecondary ?? '#286b35';
    const highlight = def?.colorAccent ?? '#b8f58c';

    const scale = TILE_SIZE / 48;
    const sway = Math.round(Math.sin(animNowMs * 0.0025 + plant.x * 0.7) * (stage === 'mature' ? 2 : 1));
    const growthScale = stage === 'planted' ? 0.08 : stage === 'sprout' ? 0.28 : stage === 'young' ? 0.52 : stage === 'developing' ? 0.78 : 1;

    // Soil-sown Crop Seeds grow as distinct archetype-aware multi-stage vegetable/fruit crop beds
    if (isCropSeed(plant.seedId)) {
      drawPlantedCropStage(ctx, plant, sx, sy, animNowMs, wallNowMs, getTileSprite);
      return;
    }

    const canopyW = Math.round((14 + growthScale * 26) * scale);
    const canopyH = Math.round((8 + growthScale * 20) * scale);
    const canopyX = sx + Math.round((TILE_SIZE - canopyW) / 2) + sway;
    const canopyY = sy + Math.round(38 * scale) - canopyH - Math.round(growthScale * 10 * scale);
    const potKey = `${plant.x},${plant.y}`;
    const pIdx = tileIndexIn(this.world, plant.x, plant.y);
    if (this.world.seedPots?.[potKey] || this.world.fg[pIdx] === ITEM_IDS.SEED_POT) {
      ctx.drawImage(getTileSprite(ITEM_IDS.SEED_POT), sx, sy, TILE_SIZE, TILE_SIZE);
    }

    if (stage === 'planted') {
      if (!this.world.seedPots?.[potKey] && this.world.fg[pIdx] !== ITEM_IDS.SEED_POT) {
        ctx.fillStyle = '#151b26'; ctx.fillRect(sx + Math.round(14 * scale), sy + Math.round(36 * scale), Math.round(20 * scale), Math.round(12 * scale));
        ctx.fillStyle = '#6b4222'; ctx.fillRect(sx + Math.round(16 * scale), sy + Math.round(38 * scale), Math.round(16 * scale), Math.round(8 * scale));
      }
      const seedSize = Math.round(16 * scale);
      ctx.drawImage(
        getTileSprite(plant.seedId),
        Math.round(sx + (TILE_SIZE - seedSize) * 0.5),
        sy + Math.round(26 * scale),
        seedSize,
        seedSize
      );
      return;
    }

    if (stage === 'sprout') {
      const cxStem = sx + Math.round(24 * scale) + sway;
      ctx.fillStyle = '#151b26';
      ctx.fillRect(cxStem - 2, sy + Math.round(22 * scale), Math.round(4 * scale), Math.round(16 * scale));
      ctx.fillStyle = '#7c4e2a';
      ctx.fillRect(cxStem - 1, sy + Math.round(23 * scale), Math.round(2 * scale), Math.round(14 * scale));
      ctx.fillStyle = shadeLeaf;
      ctx.fillRect(cxStem - Math.round(8 * scale), sy + Math.round(19 * scale), Math.round(16 * scale), Math.round(7 * scale));
      ctx.fillStyle = leafColor;
      ctx.fillRect(cxStem - Math.round(6 * scale), sy + Math.round(18 * scale), Math.round(12 * scale), Math.round(6 * scale));
      ctx.fillStyle = highlight;
      ctx.fillRect(cxStem - Math.round(4 * scale), sy + Math.round(19 * scale), Math.round(4 * scale), Math.round(3 * scale));
      return;
    }

    const trunkH = Math.round((9 + growthScale * 25) * scale);
    const trunkW = Math.round((3 + growthScale * 7) * scale);
    ctx.fillStyle = '#151b26'; ctx.fillRect(sx + Math.round(24 * scale) - Math.floor(trunkW / 2), sy + TILE_SIZE - trunkH, trunkW + Math.round(2 * scale), trunkH);
    ctx.fillStyle = '#6b4222'; ctx.fillRect(sx + Math.round(24 * scale) - Math.floor(trunkW / 2) + 1, sy + TILE_SIZE - trunkH + 1, trunkW, trunkH - 1);
    ctx.fillStyle = '#a36836'; ctx.fillRect(sx + Math.round(24 * scale) - Math.floor(trunkW / 2) + 1, sy + TILE_SIZE - trunkH + 2, Math.round(2 * scale), trunkH - 3);
    // Seed IDs select a stable species silhouette while each species keeps its own palette.
    const species = Math.abs(plant.seedId) % 3;
    const layers = species === 0
      ? [
          { inset: 7, y: 0, h: Math.max(3, Math.floor(canopyH * 0.38)) },
          { inset: 3, y: Math.floor(canopyH * 0.25), h: Math.max(4, Math.floor(canopyH * 0.48)) },
          { inset: 0, y: Math.floor(canopyH * 0.58), h: Math.max(3, Math.floor(canopyH * 0.42)) },
        ]
      : species === 1
        ? [
            { inset: Math.floor(canopyW * 0.34), y: 0, h: Math.max(3, Math.floor(canopyH * 0.34)) },
            { inset: Math.floor(canopyW * 0.2), y: Math.floor(canopyH * 0.25), h: Math.max(4, Math.floor(canopyH * 0.38)) },
            { inset: Math.floor(canopyW * 0.05), y: Math.floor(canopyH * 0.55), h: Math.max(3, Math.floor(canopyH * 0.45)) },
          ]
        : [
            { inset: Math.floor(canopyW * 0.24), y: 0, h: Math.max(3, Math.floor(canopyH * 0.3)) },
            { inset: Math.floor(canopyW * 0.1), y: Math.floor(canopyH * 0.22), h: Math.max(4, Math.floor(canopyH * 0.36)) },
            { inset: 0, y: Math.floor(canopyH * 0.5), h: Math.max(3, Math.floor(canopyH * 0.5)) },
          ];
    for (const layer of layers) {
      const layerW = Math.max(4, canopyW - layer.inset * 2);
      const layerX = canopyX + layer.inset;
      const layerY = canopyY + layer.y;
      ctx.fillStyle = '#151b26';
      ctx.fillRect(layerX - 2, layerY - 1, layerW + 4, layer.h + 2);
      ctx.fillStyle = shadeLeaf;
      ctx.fillRect(layerX, layerY, layerW, layer.h);
      ctx.fillStyle = leafColor;
      ctx.fillRect(layerX + 1, layerY + 1, Math.max(2, layerW - 2), Math.max(2, layer.h - 2));
    }
    ctx.fillStyle = highlight;
    ctx.fillRect(canopyX + Math.max(2, Math.floor(canopyW * 0.24)), canopyY + 2,
      Math.max(3, Math.floor(canopyW * 0.25)), Math.max(2, Math.floor(canopyH * 0.2)));
    if (stage === 'developing') {
      // Developing unripe blossom/bud dots
      ctx.fillStyle = highlight;
      ctx.fillRect(canopyX + 4, canopyY + Math.floor(canopyH * 0.5), 4, 4);
      ctx.fillRect(canopyX + canopyW - 8, canopyY + Math.floor(canopyH * 0.42), 4, 4);
    }
    if (stage === 'mature') {
      // Mature ripe fruit/crystal clusters on canopy + twinkle
      ctx.fillStyle = '#151b26';
      ctx.fillRect(canopyX + 3, canopyY + Math.floor(canopyH * 0.45), 6, 6);
      ctx.fillRect(canopyX + canopyW - 10, canopyY + Math.floor(canopyH * 0.38), 6, 6);
      ctx.fillStyle = highlight;
      ctx.fillRect(canopyX + 4, canopyY + Math.floor(canopyH * 0.45) + 1, 4, 4);
      ctx.fillRect(canopyX + canopyW - 9, canopyY + Math.floor(canopyH * 0.38) + 1, 4, 4);
      const glint = 0.35 + 0.3 * Math.sin(animNowMs * 0.005 + plant.x);
      ctx.fillStyle = `rgba(255, 255, 210, ${glint})`;
      ctx.fillRect(canopyX + Math.floor(canopyW * 0.5), canopyY + 3, 4, 4);
    }
  }

  private drawCharacter(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    facing: 1 | -1,
    vx: number,
    vy: number,
    grounded: boolean,
    punching: boolean,
    placing: boolean,
    shirtColor: string,
    walkPhase: number,
    nowMs: number,
    punchProgress: number,
    equipped?: EquippedWearables,
    actionKind: 'punch' | 'mine' = 'punch',
    landing = false,
    fishingState: 'none' | 'hold' | 'reel' | 'yank' = 'none',
    placeProgress = 0.5,
    aimX?: number,
    aimY?: number,
    fishingYankProgress = 0.35
  ): number {
    const drawX = Math.round(screenX + (PLAYER_WIDTH - PLAYER_LOGICAL_W) * 0.5);
    const drawY = Math.round(screenY + PLAYER_HEIGHT - PLAYER_LOGICAL_H);

    return drawModularCharacter(ctx, drawX, drawY, {
      facing,
      vx,
      vy,
      grounded,
      punching,
      placing,
      shirtColor,
      walkPhase,
      nowMs,
      punchProgress,
      placeProgress,
      actionKind,
      aimX,
      aimY,
      landing,
      fishingState,
      fishingYankProgress,
      equipped,
    });
  }
}

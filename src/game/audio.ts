import { getItemDef, ITEM_IDS } from './catalog.ts';

export type SoundMaterial =
  | 'dirt'
  | 'wood'
  | 'stone'
  | 'glass'
  | 'metal'
  | 'foliage'
  | 'fluid';

export function getMaterialForItem(itemId?: number): SoundMaterial {
  if (!itemId || itemId === ITEM_IDS.AIR || itemId === ITEM_IDS.BG_SKY) {
    return 'dirt';
  }
  const def = getItemDef(itemId);
  if (!def) return 'stone';

  if (def.category === 'fluid' || def.fluidKind) {
    return 'fluid';
  }
  if (def.category === 'seed' || def.category === 'misc') {
    return 'foliage';
  }
  if (def.category === 'lock') {
    return 'metal';
  }

  const key = def.key.toLowerCase();
  const name = def.name.toLowerCase();

  // Glass, Ice, Crystal, Gems, Cores
  if (
    key.includes('glass') ||
    key.includes('window') ||
    key.includes('ice') ||
    key.includes('icicle') ||
    key.includes('crystal') ||
    key.includes('snow') ||
    key.includes('salt') ||
    itemId === ITEM_IDS.WORLD_CORE ||
    itemId === ITEM_IDS.WORLD_BLAST
  ) {
    return 'glass';
  }

  // Metal, Machines, Locks, Terminals, Ingots, Portals
  if (
    key.includes('lock') ||
    key.includes('vending') ||
    key.includes('bfg') ||
    key.includes('terminal') ||
    key.includes('portal') ||
    key.includes('atm') ||
    key.includes('vaultbox') ||
    key.includes('matteragen') ||
    key.includes('ingot') ||
    key.includes('iron') ||
    key.includes('copper') ||
    key.includes('steel') ||
    key.includes('zinc') ||
    key.includes('corten') ||
    key.includes('metal') ||
    key.includes('conduit') ||
    key.includes('girder') ||
    key.includes('spikes') ||
    key.includes('dungeon_door')
  ) {
    return 'metal';
  }

  // Wood, Planks, Platforms, Doors, Signs, Roots, Bamboo
  if (
    key.includes('wood') ||
    key.includes('oak') ||
    key.includes('walnut') ||
    key.includes('pine') ||
    key.includes('cedar') ||
    key.includes('parquet') ||
    key.includes('timber') ||
    key.includes('door') ||
    key.includes('sign') ||
    key.includes('platform') ||
    key.includes('root') ||
    key.includes('bamboo')
  ) {
    return 'wood';
  }

  // Foliage, Flowers, Crops, Bushes, Hedges, Mushrooms
  if (
    key.includes('daisy') ||
    key.includes('rose') ||
    key.includes('poppy') ||
    key.includes('mushroom') ||
    key.includes('wheat') ||
    key.includes('bush') ||
    key.includes('hedge') ||
    key.includes('blueberry') ||
    key.includes('cactus') ||
    key.includes('dune_grass')
  ) {
    return 'foliage';
  }

  // Dirt, Grass, Sand, Gravel, Clay, Permafrost, Bounce Pad
  if (
    key.includes('dirt') ||
    key.includes('grass') ||
    key.includes('sand') ||
    key.includes('gravel') ||
    key.includes('clay') ||
    key.includes('permafrost') ||
    key.includes('bounce') ||
    name.includes('dirt') ||
    name.includes('sand')
  ) {
    return 'dirt';
  }

  // Default to stone/masonry (rock, bricks, cave wall, limestone, shale, granite, veins, furnace, bedrock)
  return 'stone';
}

type ThemeMode = 'none' | 'menu' | 'world';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;
  private brownNoiseBuf: AudioBuffer | null = null;

  private _muted = false;
  private userUnlocked = false;
  private unlockListenersBound = false;
  private themeTimer: number | null = null;
  private themeStep = 0;
  private currentTheme: ThemeMode = 'none';
  private stepFootIndex = 0;
  private lastStepAt = 0;

  constructor() {
    this.bindUserGestureUnlock();
  }

  private bindUserGestureUnlock() {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;
    const onGesture = () => {
      this.userUnlocked = true;
      if (this.ctx && this.ctx.state === 'suspended' && !this._muted) {
        this.ctx.resume().catch(() => {});
      }
      window.removeEventListener('pointerdown', onGesture, true);
      window.removeEventListener('keydown', onGesture, true);
      window.removeEventListener('touchstart', onGesture, true);
    };
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
  }

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(val: boolean) {
    this._muted = Boolean(val);
    if (this._muted) {
      this.stopAuthWarpBed(0.03);
    }
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setTargetAtTime(this._muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
      } catch {
        // ignore
      }
    }
  }

  private ensureContext(fromUserGesture = false): AudioContext | null {
    if (this._muted || typeof window === 'undefined') return null;
    if (fromUserGesture) {
      this.userUnlocked = true;
    } else if (!this.userUnlocked) {
      const ua = (navigator as unknown as { userActivation?: { hasBeenActive?: boolean } })
        .userActivation;
      if (ua?.hasBeenActive) {
        this.userUnlocked = true;
      } else {
        return null;
      }
    }
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = 0.85;
          this.masterGain.connect(this.ctx.destination);
          this.initNoiseBuffers(this.ctx);
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      if (!fromUserGesture && !this.userUnlocked) {
        return null;
      }
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getDestination(ctx: AudioContext): AudioNode {
    return this.masterGain ?? ctx.destination;
  }

  private initNoiseBuffers(ctx: AudioContext) {
    const length = ctx.sampleRate * 2; // 2 seconds of precomputed organic noise
    this.whiteNoiseBuf = ctx.createBuffer(1, length, ctx.sampleRate);
    this.pinkNoiseBuf = ctx.createBuffer(1, length, ctx.sampleRate);
    this.brownNoiseBuf = ctx.createBuffer(1, length, ctx.sampleRate);

    const white = this.whiteNoiseBuf.getChannelData(0);
    const pink = this.pinkNoiseBuf.getChannelData(0);
    const brown = this.brownNoiseBuf.getChannelData(0);

    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    let lastBrown = 0;

    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      white[i] = w;

      // Paul Kellet's pink noise filter
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pink[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;

      // Brown (1/f^2) organic rumble noise
      lastBrown = (lastBrown + 0.02 * w) / 1.02;
      brown[i] = lastBrown * 3.2;
    }
  }

  /**
   * Plays a filtered organic noise burst (crucial for natural footsteps, soil crunch, wood splinters, water splash)
   */
  private playNoiseGrain(opts: {
    noiseType?: 'white' | 'pink' | 'brown';
    filterType?: BiquadFilterType;
    freq: number;
    endFreq?: number;
    q?: number;
    attack?: number;
    duration: number;
    volume: number;
    delay?: number;
  }) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const buf =
      opts.noiseType === 'brown'
        ? this.brownNoiseBuf
        : opts.noiseType === 'white'
          ? this.whiteNoiseBuf
          : this.pinkNoiseBuf;
    if (!buf) return;

    try {
      const start = ctx.currentTime + (opts.delay ?? 0);
      const attack = opts.attack ?? 0.003;
      const dur = Math.max(0.015, opts.duration);

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType ?? 'bandpass';
      filter.Q.setValueAtTime(opts.q ?? 1.8, start);
      filter.frequency.setValueAtTime(Math.max(40, opts.freq), start);
      if (opts.endFreq && opts.endFreq !== opts.freq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), start + dur);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(opts.volume, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.getDestination(ctx));

      const randomOffset = Math.random() * Math.max(0.1, buf.duration - dur - 0.05);
      src.start(start, randomOffset, dur + 0.02);
      src.stop(start + dur + 0.025);
    } catch {
      // ignore audio context timing edge cases
    }
  }

  /**
   * Plays a warm filtered physical body resonance (thud, woody knock, crystal bell, bass pluck)
   */
  private playResonantVoice(opts: {
    type?: OscillatorType;
    freq: number;
    endFreq?: number;
    duration: number;
    volume: number;
    attack?: number;
    cutoff?: number;
    delay?: number;
    detuneCents?: number;
  }) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + (opts.delay ?? 0);
      const attack = opts.attack ?? 0.004;
      const dur = Math.max(0.015, opts.duration);

      const osc = ctx.createOscillator();
      osc.type = opts.type ?? 'triangle';
      if (opts.detuneCents) {
        osc.detune.setValueAtTime(opts.detuneCents, start);
      }
      osc.frequency.setValueAtTime(Math.max(24, opts.freq), start);
      if (opts.endFreq && opts.endFreq !== opts.freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, opts.endFreq), start + dur);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(opts.volume, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      if (opts.cutoff) {
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(opts.cutoff, start);
        lpf.frequency.exponentialRampToValueAtTime(Math.max(120, opts.cutoff * 0.35), start + dur);
        osc.connect(lpf);
        lpf.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(this.getDestination(ctx));
      osc.start(start);
      osc.stop(start + dur + 0.015);
    } catch {
      // ignore
    }
  }

  // ============================================================================
  // 1. NATURAL SURFACE-AWARE WALKING & LANDING
  // ============================================================================

  public footstep(groundItemId?: number, inFluid = false) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastStepAt < 145) return;
    this.lastStepAt = now;

    const material: SoundMaterial = inFluid ? 'fluid' : getMaterialForItem(groundItemId);
    // Alternate left and right foot pitch slightly for natural human gait
    const footParity = this.stepFootIndex++ % 2 === 0 ? 0.96 : 1.05;
    const jitter = (0.97 + Math.random() * 0.06) * footParity;

    switch (material) {
      case 'fluid': {
        // Wading splash & water slosh
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 720 * jitter,
          endFreq: 1450 * jitter,
          q: 2.2,
          attack: 0.01,
          duration: 0.11,
          volume: 0.055,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 280 * jitter,
          endFreq: 540 * jitter,
          duration: 0.075,
          volume: 0.032,
          delay: 0.02,
        });
        break;
      }
      case 'wood': {
        // Hollow wooden floorboard step
        this.playResonantVoice({
          type: 'triangle',
          freq: 175 * jitter,
          endFreq: 92 * jitter,
          duration: 0.055,
          volume: 0.055,
          cutoff: 650,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 340 * jitter,
          endFreq: 250 * jitter,
          duration: 0.04,
          volume: 0.03,
        });
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 1100 * jitter,
          q: 3.0,
          duration: 0.03,
          volume: 0.035,
        });
        break;
      }
      case 'stone': {
        // Crisp boot sole on cobblestone/rock
        this.playResonantVoice({
          type: 'sine',
          freq: 145 * jitter,
          endFreq: 62 * jitter,
          duration: 0.045,
          volume: 0.05,
        });
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'bandpass',
          freq: 2200 * jitter,
          endFreq: 1600 * jitter,
          q: 2.6,
          duration: 0.032,
          volume: 0.042,
        });
        break;
      }
      case 'glass': {
        // Crisp snow/ice/crystal crunch step
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'bandpass',
          freq: 2900 * jitter,
          endFreq: 1900 * jitter,
          q: 2.0,
          duration: 0.048,
          volume: 0.045,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 980 * jitter,
          endFreq: 680 * jitter,
          duration: 0.04,
          volume: 0.02,
        });
        break;
      }
      case 'metal': {
        // Metallic grate boot clank
        this.playResonantVoice({
          type: 'triangle',
          freq: 460 * jitter,
          endFreq: 290 * jitter,
          duration: 0.055,
          volume: 0.04,
          cutoff: 1600,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 1120 * jitter,
          endFreq: 860 * jitter,
          duration: 0.045,
          volume: 0.022,
        });
        break;
      }
      case 'foliage':
      case 'dirt':
      default: {
        // Soft cushioned earth thud + grass/gravel brush
        this.playResonantVoice({
          type: 'sine',
          freq: 112 * jitter,
          endFreq: 46 * jitter,
          duration: 0.055,
          volume: 0.06,
        });
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 1550 * jitter,
          endFreq: 950 * jitter,
          q: 1.5,
          attack: 0.005,
          duration: 0.052,
          volume: 0.045,
          delay: 0.008,
        });
        break;
      }
    }
  }

  public jump(isBouncePad = false) {
    const jitter = 0.97 + Math.random() * 0.06;
    if (isBouncePad) {
      // Springy pneumatic pad launch
      this.playResonantVoice({
        type: 'sine',
        freq: 165 * jitter,
        endFreq: 560 * jitter,
        duration: 0.19,
        volume: 0.085,
      });
      this.playResonantVoice({
        type: 'triangle',
        freq: 330 * jitter,
        endFreq: 840 * jitter,
        duration: 0.15,
        volume: 0.045,
        cutoff: 1800,
        delay: 0.02,
      });
      this.playNoiseGrain({
        noiseType: 'pink',
        filterType: 'bandpass',
        freq: 600,
        endFreq: 2200,
        q: 1.6,
        duration: 0.14,
        volume: 0.05,
      });
      return;
    }

    // Natural physical push-off from ground + upward cloth/air whoosh
    this.playResonantVoice({
      type: 'sine',
      freq: 118 * jitter,
      endFreq: 245 * jitter,
      duration: 0.095,
      volume: 0.065,
    });
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 420 * jitter,
      endFreq: 1380 * jitter,
      q: 1.6,
      attack: 0.01,
      duration: 0.11,
      volume: 0.048,
    });
  }

  public land(groundItemId?: number, inFluid = false) {
    const jitter = 0.96 + Math.random() * 0.08;
    // Deep cushioned body landing thud
    this.playResonantVoice({
      type: 'sine',
      freq: 135 * jitter,
      endFreq: 38 * jitter,
      duration: 0.085,
      volume: 0.085,
    });
    // Accompany with a natural surface scatter/step slightly offset (heel -> toe)
    this.lastStepAt = 0;
    this.footstep(groundItemId, inFluid);
  }

  // ============================================================================
  // 2. MATERIAL-AWARE TOOL SWING, BLOCK HIT, BLOCK BREAK & PLACEMENT
  // ============================================================================

  /**
   * Natural air whoosh when swinging Fist, Pickaxe, or Rod
   */
  public swingTool(toolItemId?: number) {
    const def = toolItemId ? getItemDef(toolItemId) : undefined;
    const jitter = 0.95 + Math.random() * 0.1;

    if (def?.toolKind === 'pickaxe') {
      // Heavy tool arc whoosh
      this.playNoiseGrain({
        noiseType: 'pink',
        filterType: 'bandpass',
        freq: 520 * jitter,
        endFreq: 1950 * jitter,
        q: 1.8,
        attack: 0.008,
        duration: 0.09,
        volume: 0.055,
      });
      this.playResonantVoice({
        type: 'triangle',
        freq: 195 * jitter,
        endFreq: 95 * jitter,
        duration: 0.07,
        volume: 0.045,
        cutoff: 700,
      });
    } else {
      // Nimble fist punch whoosh
      this.playNoiseGrain({
        noiseType: 'pink',
        filterType: 'bandpass',
        freq: 680 * jitter,
        endFreq: 1480 * jitter,
        q: 1.5,
        attack: 0.006,
        duration: 0.075,
        volume: 0.05,
      });
      this.playResonantVoice({
        type: 'sine',
        freq: 165 * jitter,
        endFreq: 78 * jitter,
        duration: 0.06,
        volume: 0.05,
      });
    }
  }

  /**
   * Backwards-compatible punch() that plays a natural physical strike
   */
  public punch(targetItemId?: number, toolItemId?: number) {
    this.swingTool(toolItemId);
    if (targetItemId && targetItemId !== ITEM_IDS.AIR) {
      this.hitBlock(targetItemId, toolItemId, 0.25);
    }
  }

  /**
   * Material-accurate block impact sound when damaging a tile
   * Pitch rises subtly with damageProgress (0..1) so player hears the block weakening!
   */
  public hitBlock(itemId?: number, toolItemId?: number, damageProgress = 0) {
    const material = getMaterialForItem(itemId);
    const toolDef = toolItemId ? getItemDef(toolItemId) : undefined;
    const isPickaxe = toolDef?.toolKind === 'pickaxe';
    const progressPitch = 1 + Math.max(0, Math.min(1, damageProgress)) * 0.18;
    const jitter = (0.95 + Math.random() * 0.1) * progressPitch;

    switch (material) {
      case 'dirt': {
        // Earthy shovel/fist crunch + soil grains
        this.playResonantVoice({
          type: 'sine',
          freq: 140 * jitter,
          endFreq: 52,
          duration: 0.075,
          volume: 0.08,
        });
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 920 * jitter,
          endFreq: 520,
          q: 1.3,
          duration: 0.08,
          volume: 0.075,
        });
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'bandpass',
          freq: 2600 * jitter,
          q: 2.4,
          duration: 0.045,
          volume: 0.035,
          delay: 0.015,
        });
        break;
      }

      case 'wood': {
        // Hollow resonant timber knock
        this.playResonantVoice({
          type: 'triangle',
          freq: 255 * jitter,
          endFreq: 145 * jitter,
          duration: 0.07,
          volume: 0.085,
          cutoff: 950,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 485 * jitter,
          endFreq: 360 * jitter,
          duration: 0.05,
          volume: 0.055,
        });
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 1400 * jitter,
          q: 2.5,
          duration: 0.035,
          volume: 0.05,
        });
        break;
      }

      case 'stone': {
        // Chiseled stone thud + mineral pickaxe clink
        this.playResonantVoice({
          type: 'triangle',
          freq: 195 * jitter,
          endFreq: 75,
          duration: 0.07,
          volume: 0.08,
          cutoff: 800,
        });
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'bandpass',
          freq: 2400 * jitter,
          endFreq: 1300,
          q: 2.2,
          duration: 0.055,
          volume: 0.065,
        });
        if (isPickaxe) {
          // Metallic pickaxe spark ping on rock
          this.playResonantVoice({
            type: 'sine',
            freq: 1480 * jitter,
            endFreq: 1120 * jitter,
            duration: 0.065,
            volume: 0.04,
          });
        }
        break;
      }

      case 'glass': {
        // Crystalline ice/glass clink
        this.playResonantVoice({
          type: 'sine',
          freq: 1680 * jitter,
          endFreq: 1420 * jitter,
          duration: 0.08,
          volume: 0.055,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 2640 * jitter,
          endFreq: 2380 * jitter,
          duration: 0.06,
          volume: 0.04,
          delay: 0.008,
        });
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'highpass',
          freq: 3600,
          q: 1.5,
          duration: 0.035,
          volume: 0.045,
        });
        break;
      }

      case 'metal': {
        // Anvil/metal hull strike with inharmonic partials
        this.playResonantVoice({
          type: 'triangle',
          freq: 540 * jitter,
          endFreq: 490 * jitter,
          duration: 0.095,
          volume: 0.065,
          cutoff: 2200,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 1190 * jitter,
          endFreq: 1080 * jitter,
          duration: 0.08,
          volume: 0.045,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 1940 * jitter,
          endFreq: 1780 * jitter,
          duration: 0.06,
          volume: 0.03,
        });
        break;
      }

      case 'foliage': {
        // Crisp leaf rustle & stem chop
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 2300 * jitter,
          endFreq: 1200,
          q: 1.4,
          duration: 0.075,
          volume: 0.065,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 290 * jitter,
          endFreq: 140,
          duration: 0.05,
          volume: 0.045,
        });
        break;
      }

      case 'fluid': {
        // Water/liquid splash
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 850 * jitter,
          endFreq: 1750 * jitter,
          q: 2.0,
          duration: 0.1,
          volume: 0.06,
        });
        break;
      }
    }
  }

  /**
   * Multi-layered material-specific block destruction sound
   */
  public breakBlock(itemId?: number) {
    const material = getMaterialForItem(itemId);
    const jitter = 0.95 + Math.random() * 0.1;

    switch (material) {
      case 'dirt': {
        // Deep soil crumble + 3 cascading earth/pebble scatter grains
        this.playResonantVoice({
          type: 'sine',
          freq: 135 * jitter,
          endFreq: 38,
          duration: 0.16,
          volume: 0.1,
        });
        for (let i = 0; i < 3; i++) {
          this.playNoiseGrain({
            noiseType: 'pink',
            filterType: 'bandpass',
            freq: (1150 - i * 210) * jitter,
            endFreq: 420,
            q: 1.2,
            duration: 0.11,
            volume: 0.08 - i * 0.018,
            delay: i * 0.038,
          });
        }
        // Pebble scatter pops
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'bandpass',
          freq: 2800 * jitter,
          q: 2.2,
          duration: 0.08,
          volume: 0.045,
          delay: 0.03,
        });
        break;
      }

      case 'wood': {
        // Crisp timber splinter crack + 3 tumbling hollow wooden plank clatters
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'bandpass',
          freq: 1950 * jitter,
          endFreq: 900,
          q: 1.8,
          duration: 0.09,
          volume: 0.085,
        });
        const woodPitches = [310, 235, 175];
        woodPitches.forEach((p, idx) => {
          this.playResonantVoice({
            type: 'triangle',
            freq: p * jitter,
            endFreq: p * 0.58 * jitter,
            duration: 0.085,
            volume: 0.08 - idx * 0.018,
            cutoff: 1100,
            delay: idx * 0.042,
          });
        });
        break;
      }

      case 'stone': {
        // Heavy rock fracture + tumbling cobblestone debris
        this.playResonantVoice({
          type: 'triangle',
          freq: 165 * jitter,
          endFreq: 42,
          duration: 0.19,
          volume: 0.105,
          cutoff: 650,
        });
        this.playNoiseGrain({
          noiseType: 'brown',
          filterType: 'lowpass',
          freq: 520,
          duration: 0.21,
          volume: 0.09,
        });
        const stoneShards = [420, 310, 240, 185];
        stoneShards.forEach((freq, idx) => {
          this.playNoiseGrain({
            noiseType: 'white',
            filterType: 'bandpass',
            freq: (2200 - idx * 320) * jitter,
            q: 2.4,
            duration: 0.065,
            volume: 0.065 - idx * 0.012,
            delay: idx * 0.038,
          });
          this.playResonantVoice({
            type: 'sine',
            freq: freq * jitter,
            endFreq: freq * 0.55,
            duration: 0.06,
            volume: 0.055 - idx * 0.01,
            delay: idx * 0.038,
          });
        });
        break;
      }

      case 'glass': {
        // Crisp glass/crystal shatter + cascading 5-shard high-frequency tinkle
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'highpass',
          freq: 2800,
          q: 1.4,
          duration: 0.11,
          volume: 0.075,
        });
        const shards = [2250, 3180, 2680, 3840, 4420];
        shards.forEach((f, idx) => {
          this.playResonantVoice({
            type: 'sine',
            freq: f * jitter,
            endFreq: f * 0.88 * jitter,
            duration: 0.09 - idx * 0.01,
            volume: 0.055 - idx * 0.008,
            delay: idx * 0.032,
          });
        });
        break;
      }

      case 'metal': {
        // Heavy metallic unbolting & resonant plate drop
        this.playResonantVoice({
          type: 'triangle',
          freq: 480 * jitter,
          endFreq: 180 * jitter,
          duration: 0.18,
          volume: 0.085,
          cutoff: 1900,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 1140 * jitter,
          endFreq: 760 * jitter,
          duration: 0.15,
          volume: 0.05,
          delay: 0.02,
        });
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'bandpass',
          freq: 2600 * jitter,
          q: 2.5,
          duration: 0.09,
          volume: 0.06,
        });
        break;
      }

      case 'foliage': {
        // Lush leafy harvest swoosh + crisp stem snap
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 2400 * jitter,
          endFreq: 950,
          q: 1.2,
          duration: 0.14,
          volume: 0.085,
        });
        this.playResonantVoice({
          type: 'triangle',
          freq: 380 * jitter,
          endFreq: 165,
          duration: 0.075,
          volume: 0.065,
          cutoff: 1200,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 520 * jitter,
          endFreq: 690 * jitter,
          duration: 0.08,
          volume: 0.04,
          delay: 0.04,
        });
        break;
      }

      case 'fluid': {
        // Big liquid splash & bubbling drain
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 650,
          endFreq: 1850,
          q: 1.8,
          duration: 0.16,
          volume: 0.08,
        });
        [360, 520, 680].forEach((f, idx) => {
          this.playResonantVoice({
            type: 'sine',
            freq: f * jitter,
            endFreq: f * 1.45 * jitter,
            duration: 0.065,
            volume: 0.045,
            delay: idx * 0.035,
          });
        });
        break;
      }
    }
  }

  /**
   * Material-aware block placement acoustics
   */
  public placeBlock(itemId?: number) {
    const material = getMaterialForItem(itemId);
    const jitter = 0.96 + Math.random() * 0.08;

    switch (material) {
      case 'wood': {
        // Two-step carpentry knock
        this.playResonantVoice({
          type: 'triangle',
          freq: 220 * jitter,
          endFreq: 165 * jitter,
          duration: 0.055,
          volume: 0.075,
          cutoff: 950,
        });
        this.playResonantVoice({
          type: 'triangle',
          freq: 310 * jitter,
          endFreq: 265 * jitter,
          duration: 0.065,
          volume: 0.07,
          cutoff: 1150,
          delay: 0.028,
        });
        break;
      }
      case 'stone': {
        // Firm masonry block set + mortar brush
        this.playResonantVoice({
          type: 'sine',
          freq: 145 * jitter,
          endFreq: 58,
          duration: 0.085,
          volume: 0.085,
        });
        this.playNoiseGrain({
          noiseType: 'white',
          filterType: 'bandpass',
          freq: 1650 * jitter,
          endFreq: 1100,
          q: 2.0,
          duration: 0.055,
          volume: 0.055,
        });
        break;
      }
      case 'glass': {
        // Crisp glass/ice pane fit
        this.playResonantVoice({
          type: 'sine',
          freq: 1240 * jitter,
          endFreq: 1680 * jitter,
          duration: 0.075,
          volume: 0.055,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 2480 * jitter,
          endFreq: 2920 * jitter,
          duration: 0.06,
          volume: 0.035,
          delay: 0.015,
        });
        break;
      }
      case 'metal': {
        // Mechanical lock / machine bolt latch
        this.playResonantVoice({
          type: 'triangle',
          freq: 260 * jitter,
          endFreq: 180 * jitter,
          duration: 0.07,
          volume: 0.075,
          cutoff: 1400,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 980 * jitter,
          endFreq: 1420 * jitter,
          duration: 0.065,
          volume: 0.055,
          delay: 0.04,
        });
        break;
      }
      case 'fluid': {
        // Liquid pour & bubble
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 700,
          endFreq: 1600,
          q: 2.0,
          duration: 0.14,
          volume: 0.07,
        });
        this.playResonantVoice({
          type: 'sine',
          freq: 380 * jitter,
          endFreq: 690 * jitter,
          duration: 0.09,
          volume: 0.05,
          delay: 0.025,
        });
        break;
      }
      case 'foliage':
      case 'dirt':
      default: {
        // Compacting soil pat + earthy brush
        this.playResonantVoice({
          type: 'sine',
          freq: 130 * jitter,
          endFreq: 68,
          duration: 0.075,
          volume: 0.08,
        });
        this.playNoiseGrain({
          noiseType: 'pink',
          filterType: 'bandpass',
          freq: 1150 * jitter,
          endFreq: 780,
          q: 1.5,
          duration: 0.065,
          volume: 0.06,
        });
        break;
      }
    }
  }

  public plant() {
    const jitter = 0.96 + Math.random() * 0.08;
    // Soil dig rustle + gentle organic sprout harmonic
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 1350 * jitter,
      endFreq: 850,
      q: 1.4,
      duration: 0.08,
      volume: 0.065,
    });
    this.playResonantVoice({
      type: 'sine',
      freq: 330 * jitter,
      endFreq: 495 * jitter,
      duration: 0.09,
      volume: 0.055,
      delay: 0.025,
    });
    this.playResonantVoice({
      type: 'sine',
      freq: 495 * jitter,
      endFreq: 660 * jitter,
      duration: 0.09,
      volume: 0.04,
      delay: 0.065,
    });
  }

  // ============================================================================
  // 3. ITEM PICKUP, GEMS, FISHING, HAZARDS & DUNGEON COMBAT
  // ============================================================================

  public pickup() {
    const jitter = 0.96 + Math.random() * 0.08;
    // Soft leather pouch pop + warm marimba confirmation
    this.playResonantVoice({
      type: 'sine',
      freq: 290 * jitter,
      endFreq: 580 * jitter,
      attack: 0.003,
      duration: 0.075,
      volume: 0.07,
    });
    this.playResonantVoice({
      type: 'triangle',
      freq: 580 * jitter,
      endFreq: 870 * jitter,
      duration: 0.085,
      volume: 0.045,
      cutoff: 1800,
      delay: 0.032,
    });
  }

  public gem() {
    const jitter = 0.98 + Math.random() * 0.04;
    // Shimmering 3-note crystalline harmonic bell arpeggio
    const notes = [880, 1108.73, 1318.51, 1760]; // A5, C#6, E6, A6
    notes.forEach((freq, idx) => {
      this.playResonantVoice({
        type: 'sine',
        freq: freq * jitter,
        endFreq: freq * 1.005 * jitter,
        attack: 0.003,
        duration: 0.16,
        volume: 0.055 - idx * 0.008,
        delay: idx * 0.038,
      });
    });
  }

  public castRod() {
    // Rod whip whoosh + delayed water bobber plop
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 580,
      endFreq: 2400,
      q: 2.2,
      attack: 0.01,
      duration: 0.12,
      volume: 0.065,
    });
    this.playResonantVoice({
      type: 'sine',
      freq: 360,
      endFreq: 740,
      duration: 0.09,
      volume: 0.05,
      delay: 0.14,
    });
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 1100,
      endFreq: 1800,
      q: 2.0,
      duration: 0.09,
      volume: 0.05,
      delay: 0.15,
    });
  }

  public fishingBite() {
    // Energetic bobber plunge gulp + splash
    this.playResonantVoice({
      type: 'sine',
      freq: 620,
      endFreq: 240,
      duration: 0.11,
      volume: 0.085,
    });
    this.playResonantVoice({
      type: 'sine',
      freq: 380,
      endFreq: 760,
      duration: 0.11,
      volume: 0.075,
      delay: 0.08,
    });
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 950,
      endFreq: 2100,
      q: 1.8,
      duration: 0.15,
      volume: 0.075,
      delay: 0.04,
    });
  }

  private fishingWaitTimer: number | null = null;
  private lastReelRattleAt = 0;

  public startFishingWaitLoop() {
    this.stopFishingWaitLoop();
    if (typeof window === 'undefined') return;
    this.fishingWaitTimer = window.setInterval(() => {
      if (this._muted) return;
      // Subtle ambient water lap while waiting for a bite
      this.playNoiseGrain({
        noiseType: 'pink',
        filterType: 'bandpass',
        freq: 520 + Math.random() * 180,
        endFreq: 760,
        q: 2.4,
        attack: 0.04,
        duration: 0.16,
        volume: 0.014,
      });
    }, 1650);
  }

  public stopFishingWaitLoop() {
    if (this.fishingWaitTimer !== null) {
      clearInterval(this.fishingWaitTimer);
      this.fishingWaitTimer = null;
    }
  }

  public fishingStrikeAlert() {
    // Crisp high-visibility STRIKE chime + energetic bobber splash
    this.fishingBite();
    this.playResonantVoice({
      type: 'triangle',
      freq: 880,
      endFreq: 1320,
      attack: 0.004,
      duration: 0.14,
      volume: 0.075,
      cutoff: 3200,
    });
    this.playResonantVoice({
      type: 'sine',
      freq: 1320,
      endFreq: 1760,
      attack: 0.004,
      duration: 0.15,
      volume: 0.055,
      delay: 0.055,
    });
  }

  public fishingHookSet() {
    // Tactile rod set snap + water tug
    this.playNoiseGrain({
      noiseType: 'white',
      filterType: 'bandpass',
      freq: 1750,
      endFreq: 950,
      q: 2.0,
      duration: 0.09,
      volume: 0.07,
    });
    this.playResonantVoice({
      type: 'triangle',
      freq: 420,
      endFreq: 690,
      duration: 0.11,
      volume: 0.07,
      cutoff: 2100,
    });
  }

  public fishingLureStolen() {
    // Quick descending thief-nibble pluck
    this.playResonantVoice({
      type: 'sawtooth',
      freq: 460,
      endFreq: 190,
      duration: 0.16,
      volume: 0.06,
      cutoff: 1200,
    });
    this.playResonantVoice({
      type: 'triangle',
      freq: 260,
      endFreq: 110,
      duration: 0.18,
      volume: 0.055,
      cutoff: 800,
      delay: 0.09,
    });
  }

  public fishingReelRattle(overlapping: boolean, stress: number, fishRunActive: boolean) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minInterval = fishRunActive ? 110 : overlapping ? 155 : 220;
    if (now - this.lastReelRattleAt < minInterval) return;
    this.lastReelRattleAt = now;

    if (overlapping) {
      // Smooth mechanical reel click
      this.playResonantVoice({
        type: 'triangle',
        freq: 760 + stress * 180,
        endFreq: 920 + stress * 200,
        duration: 0.028,
        volume: 0.032,
        cutoff: 2400,
      });
    } else {
      // Strained line whine during off-target / Fish Run
      this.playResonantVoice({
        type: 'sawtooth',
        freq: fishRunActive ? 540 + stress * 320 : 380 + stress * 200,
        endFreq: fishRunActive ? 420 : 320,
        duration: 0.055,
        volume: fishRunActive ? 0.042 : 0.025,
        cutoff: 1400,
      });
    }
  }

  public fishingFishRunStart() {
    // Urgent splashing surge + warning pulse
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 1100,
      endFreq: 2400,
      q: 1.6,
      duration: 0.22,
      volume: 0.07,
    });
    this.playResonantVoice({
      type: 'sawtooth',
      freq: 310,
      endFreq: 620,
      duration: 0.14,
      volume: 0.05,
      cutoff: 1600,
    });
  }

  public fishingLineSnap() {
    // Crisp monofilament snap + low splash
    this.playNoiseGrain({
      noiseType: 'white',
      filterType: 'highpass',
      freq: 2800,
      q: 1.5,
      duration: 0.07,
      volume: 0.085,
    });
    this.playResonantVoice({
      type: 'sawtooth',
      freq: 620,
      endFreq: 130,
      duration: 0.22,
      volume: 0.065,
      cutoff: 1200,
    });
  }

  public fishingLandReady() {
    // Bright positive 2-note chime signaling 100% LAND READY
    this.playResonantVoice({
      type: 'sine',
      freq: 783.99, // G5
      duration: 0.14,
      volume: 0.065,
    });
    this.playResonantVoice({
      type: 'sine',
      freq: 1174.66, // D6
      duration: 0.2,
      volume: 0.07,
      delay: 0.07,
    });
  }

  public fishingCatchFanfare() {
    // Celebratory 4-note catch fanfare + splash
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 900,
      endFreq: 1900,
      q: 1.8,
      duration: 0.16,
      volume: 0.055,
    });
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playResonantVoice({
        type: 'triangle',
        freq: f,
        endFreq: f * 1.01,
        duration: 0.2,
        volume: 0.065 - idx * 0.005,
        cutoff: 2800,
        delay: idx * 0.065,
      });
    });
  }

  private lastReelerClickAt = 0;
  private lastWaterGlideAt = 0;
  private lastReelerRatchetAt = 0;

  public fishingDazeStart() {
    // Distinct dreamy stun warble + shimmering chime when Fish Stamina hits 0
    const notes = [740, 987.77, 1318.51];
    notes.forEach((f, idx) => {
      this.playResonantVoice({
        type: 'sine',
        freq: f,
        endFreq: f * 0.94,
        attack: 0.006,
        duration: 0.16,
        volume: 0.058 - idx * 0.008,
        delay: idx * 0.055,
      });
    });
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 820,
      endFreq: 1550,
      q: 2.2,
      duration: 0.14,
      volume: 0.038,
    });
  }

  public fishingDazeEnd() {
    // Brisk water lunge cue when fish recovers from Daze and resumes Active Tracking
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 620,
      endFreq: 1650,
      q: 1.8,
      duration: 0.16,
      volume: 0.05,
    });
    this.playResonantVoice({
      type: 'triangle',
      freq: 260,
      endFreq: 490,
      duration: 0.13,
      volume: 0.045,
      cutoff: 1600,
    });
  }

  public fishingWaterGlide(speedRatio = 0.5) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastWaterGlideAt < 140) return;
    this.lastWaterGlideAt = now;

    const clamped = Math.max(0, Math.min(1, speedRatio));
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 420 + clamped * 440,
      endFreq: 320 + clamped * 360,
      q: 2.4,
      attack: 0.015,
      duration: 0.095,
      volume: 0.012 + clamped * 0.02,
    });
  }

  public fishingReelerClick(speedRatio = 0.5) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const clampedSpeed = Math.max(0, Math.min(1, speedRatio));
    const minIntervalMs = 115 - clampedSpeed * 65; // 115ms slow -> 50ms fast
    if (now - this.lastReelerClickAt < minIntervalMs) return;
    this.lastReelerClickAt = now;

    const pitch = 680 + clampedSpeed * 520;
    this.playResonantVoice({
      type: 'triangle',
      freq: pitch,
      endFreq: pitch * 1.18,
      attack: 0.002,
      duration: 0.026,
      volume: 0.036 + clampedSpeed * 0.014,
      cutoff: 2600,
    });
  }

  public fishingReelerRatchet(overSpeedRatio = 0.5) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastReelerRatchetAt < 75) return;
    this.lastReelerRatchetAt = now;

    const intensity = Math.max(0, Math.min(1, overSpeedRatio));
    // Crisp metallic gear-slip ratchet clack communicating mechanical drag resistance
    this.playResonantVoice({
      type: 'square',
      freq: 280 + intensity * 140,
      endFreq: 135,
      attack: 0.001,
      duration: 0.038,
      volume: 0.042 + intensity * 0.02,
      cutoff: 1850,
    });
    this.playNoiseGrain({
      noiseType: 'white',
      filterType: 'bandpass',
      freq: 2100 + intensity * 900,
      q: 2.6,
      attack: 0.001,
      duration: 0.024,
      volume: 0.026 + intensity * 0.016,
    });
  }

  public fishingEscapeSplash() {
    // Line break snap + retreating water surge when Line Tension hits 0
    this.fishingLineSnap();
    this.playNoiseGrain({
      noiseType: 'pink',
      filterType: 'bandpass',
      freq: 1450,
      endFreq: 460,
      q: 1.5,
      duration: 0.28,
      volume: 0.072,
      delay: 0.04,
    });
    this.playResonantVoice({
      type: 'sine',
      freq: 340,
      endFreq: 115,
      duration: 0.24,
      volume: 0.055,
      delay: 0.06,
    });
  }

  public reelTick(tension = 0.3) {
    const pitch = 780 + Math.min(1, Math.max(0, tension)) * 640;
    this.playResonantVoice({
      type: 'triangle',
      freq: pitch,
      endFreq: pitch * 1.15,
      duration: 0.032,
      volume: 0.045,
      cutoff: 2200,
    });
  }

  public hazardHit(kind: 'acid' | 'spikes' = 'spikes') {
    if (kind === 'acid') {
      // Sizzling acid hiss + bubbling
      this.playNoiseGrain({
        noiseType: 'white',
        filterType: 'bandpass',
        freq: 3200,
        endFreq: 1400,
        q: 1.4,
        duration: 0.24,
        volume: 0.085,
      });
      this.playResonantVoice({
        type: 'sawtooth',
        freq: 220,
        endFreq: 95,
        duration: 0.18,
        volume: 0.06,
        cutoff: 700,
      });
    } else {
      // Sharp metallic spike impact
      this.playResonantVoice({
        type: 'sawtooth',
        freq: 280,
        endFreq: 68,
        duration: 0.16,
        volume: 0.09,
        cutoff: 900,
      });
      this.playNoiseGrain({
        noiseType: 'white',
        filterType: 'bandpass',
        freq: 2400,
        q: 2.2,
        duration: 0.08,
        volume: 0.07,
      });
    }
  }

  public unlock() {
    this.ensureContext(true);
    const chord = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    chord.forEach((f, idx) => {
      this.playResonantVoice({
        type: 'triangle',
        freq: f,
        endFreq: f * 1.005,
        duration: 0.22,
        volume: 0.055,
        cutoff: 2400,
        delay: idx * 0.055,
      });
    });
  }

  public dungeonAttack() {
    const jitter = 0.95 + Math.random() * 0.1;
    // Crisp steel blade air-cleave + metallic ring
    this.playNoiseGrain({
      noiseType: 'white',
      filterType: 'bandpass',
      freq: 1850 * jitter,
      endFreq: 620,
      q: 1.8,
      attack: 0.005,
      duration: 0.11,
      volume: 0.075,
    });
    this.playResonantVoice({
      type: 'triangle',
      freq: 520 * jitter,
      endFreq: 165 * jitter,
      duration: 0.11,
      volume: 0.075,
      cutoff: 1800,
    });
    this.playResonantVoice({
      type: 'sine',
      freq: 1480 * jitter,
      endFreq: 980 * jitter,
      duration: 0.085,
      volume: 0.035,
    });
  }

  public uiClick() {
    this.ensureContext(true);
    // Subtle wooden/tactile UI tap (warm, non-piercing)
    this.playResonantVoice({
      type: 'sine',
      freq: 540,
      endFreq: 720,
      attack: 0.002,
      duration: 0.032,
      volume: 0.038,
    });
  }

  // ============================================================================
  // 3B. AUTHENTICATION-TO-MAIN-MENU CINEMATIC TRANSITION AUDIO
  // Routed exclusively through SoundEngine's shared AudioContext & masterGain.
  // Guards suspended contexts to avoid delayed bursts and guarantees cleanup.
  // ============================================================================

  private authWarpBed: {
    oscA: OscillatorNode;
    oscB: OscillatorNode;
    lfo: OscillatorNode;
    lfoGain: GainNode;
    filter: BiquadFilterNode;
    bedGain: GainNode;
    noiseSrc: AudioBufferSourceNode | null;
    noiseFilter: BiquadFilterNode | null;
    noiseGain: GainNode | null;
    stopTimer: number | null;
  } | null = null;
  private authOutcomeCueRunId = 0;
  private authLaunchCueRunId = 0;

  private ensureRunningAuthAudioContext(fromUserGesture = false): AudioContext | null {
    if (this._muted || typeof window === 'undefined') return null;
    const ctx = this.ensureContext(fromUserGesture);
    if (!ctx) return null;
    // Never schedule transition oscillators onto a suspended AudioContext
    // so browsers cannot fire queued bursts upon a later resume.
    if (ctx.state !== 'running') {
      return null;
    }
    return ctx;
  }

  public authLaunchIgnite(runId = 0) {
    if (runId > 0 && this.authLaunchCueRunId === runId) return;
    if (runId > 0) this.authLaunchCueRunId = runId;
    const ctx = this.ensureRunningAuthAudioContext(true);
    if (!ctx) return;
    try {
      // Warm upward harmonic spool-up chime
      this.playResonantVoice({
        type: 'triangle',
        freq: 220,
        endFreq: 440,
        attack: 0.018,
        duration: 0.34,
        volume: 0.068,
        cutoff: 2400,
      });
      this.playResonantVoice({
        type: 'sine',
        freq: 329.63,
        endFreq: 659.25,
        attack: 0.025,
        duration: 0.32,
        volume: 0.048,
        delay: 0.04,
      });
      this.playNoiseGrain({
        noiseType: 'pink',
        filterType: 'bandpass',
        freq: 360,
        endFreq: 920,
        q: 2.2,
        attack: 0.04,
        duration: 0.3,
        volume: 0.024,
      });
    } catch {
      // Audio failure must never interrupt visual transition
    }
  }

  public authAccelSurge() {
    const ctx = this.ensureRunningAuthAudioContext(false);
    if (!ctx) return;
    try {
      // Rising filtered-noise whoosh
      this.playNoiseGrain({
        noiseType: 'pink',
        filterType: 'bandpass',
        freq: 280,
        endFreq: 1920,
        q: 1.9,
        attack: 0.06,
        duration: 0.56,
        volume: 0.042,
      });
      // Crisp retro-synth arpeggiated FTL surge
      const notes = [329.63, 440, 554.37, 659.25];
      for (let i = 0; i < notes.length; i++) {
        this.playResonantVoice({
          type: i % 2 === 0 ? 'triangle' : 'sine',
          freq: notes[i],
          endFreq: notes[i] * 1.18,
          attack: 0.006,
          duration: 0.16,
          volume: 0.036,
          cutoff: 2800,
          delay: i * 0.085,
        });
      }
    } catch {
      // ignore
    }
  }

  public startAuthWarpBed() {
    this.stopAuthWarpBed(0.03);
    const ctx = this.ensureRunningAuthAudioContext(false);
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const bedGain = ctx.createGain();
      bedGain.gain.setValueAtTime(0.0001, now);
      bedGain.gain.linearRampToValueAtTime(0.036, now + 0.2);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      filter.Q.setValueAtTime(2.0, now);

      const oscA = ctx.createOscillator();
      oscA.type = 'triangle';
      oscA.frequency.setValueAtTime(110, now);

      const oscB = ctx.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.setValueAtTime(164.81, now); // cosmic fifth

      // Subtle slow filter shimmer so long holds stay organically alive
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.85, now);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(110, now);

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(bedGain);
      bedGain.connect(this.getDestination(ctx));

      let noiseSrc: AudioBufferSourceNode | null = null;
      let noiseFilter: BiquadFilterNode | null = null;
      let noiseGain: GainNode | null = null;
      if (this.pinkNoiseBuf) {
        noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = this.pinkNoiseBuf;
        noiseSrc.loop = true;

        noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(760, now);
        noiseFilter.Q.setValueAtTime(2.6, now);

        noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.014, now);

        noiseSrc.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(bedGain);
        noiseSrc.start(now);
      }

      oscA.start(now);
      oscB.start(now);
      lfo.start(now);

      this.authWarpBed = {
        oscA,
        oscB,
        lfo,
        lfoGain,
        filter,
        bedGain,
        noiseSrc,
        noiseFilter,
        noiseGain,
        stopTimer: null,
      };
    } catch {
      this.stopAuthWarpBed(0);
    }
  }

  public stopAuthWarpBed(fadeSec = 0.14) {
    const bed = this.authWarpBed;
    if (!bed) return;
    this.authWarpBed = null;

    if (bed.stopTimer !== null) {
      clearTimeout(bed.stopTimer);
      bed.stopTimer = null;
    }

    const cleanupNodes = () => {
      try {
        bed.oscA.stop();
      } catch {
        // ignore
      }
      try {
        bed.oscB.stop();
      } catch {
        // ignore
      }
      try {
        bed.lfo.stop();
      } catch {
        // ignore
      }
      try {
        bed.noiseSrc?.stop();
      } catch {
        // ignore
      }
      try {
        bed.oscA.disconnect();
        bed.oscB.disconnect();
        bed.lfo.disconnect();
        bed.lfoGain.disconnect();
        bed.filter.disconnect();
        bed.noiseSrc?.disconnect();
        bed.noiseFilter?.disconnect();
        bed.noiseGain?.disconnect();
        bed.bedGain.disconnect();
      } catch {
        // ignore
      }
    };

    if (!this.ctx || fadeSec <= 0 || this.ctx.state !== 'running') {
      cleanupNodes();
      return;
    }

    try {
      const now = this.ctx.currentTime;
      bed.bedGain.gain.cancelScheduledValues(now);
      bed.bedGain.gain.setValueAtTime(Math.max(0.0001, bed.bedGain.gain.value), now);
      bed.bedGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      bed.stopTimer = window.setTimeout(cleanupNodes, Math.ceil(fadeSec * 1000) + 30);
    } catch {
      cleanupNodes();
    }
  }

  public authDecelSweep() {
    this.stopAuthWarpBed(0.18);
    const ctx = this.ensureRunningAuthAudioContext(false);
    if (!ctx) return;
    try {
      // Descending pitch-stabilising sweep
      this.playResonantVoice({
        type: 'sine',
        freq: 560,
        endFreq: 196,
        attack: 0.02,
        duration: 0.42,
        volume: 0.052,
        cutoff: 1800,
      });
      this.playNoiseGrain({
        noiseType: 'pink',
        filterType: 'bandpass',
        freq: 1450,
        endFreq: 260,
        q: 2.1,
        attack: 0.02,
        duration: 0.4,
        volume: 0.032,
      });
    } catch {
      // ignore
    }
  }

  public authHexFoldShift() {
    this.stopAuthWarpBed(0.08);
    const ctx = this.ensureRunningAuthAudioContext(false);
    if (!ctx) return;
    try {
      // Crisp geometric crystal fold click
      this.playResonantVoice({
        type: 'square',
        freq: 1480,
        endFreq: 980,
        attack: 0.002,
        duration: 0.045,
        volume: 0.026,
        cutoff: 3200,
      });
      // Crystalline harmonic chord shimmer
      const chord = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < chord.length; i++) {
        this.playResonantVoice({
          type: 'triangle',
          freq: chord[i],
          endFreq: chord[i] * 1.02,
          attack: 0.008,
          duration: 0.34,
          volume: 0.036 - i * 0.004,
          cutoff: 3600,
          delay: i * 0.032,
        });
      }
    } catch {
      // ignore
    }
  }

  public authArrivalSettle(runId = 0) {
    this.stopAuthWarpBed(0.06);
    if (runId > 0 && this.authOutcomeCueRunId === runId) return;
    if (runId > 0) this.authOutcomeCueRunId = runId;
    const ctx = this.ensureRunningAuthAudioContext(false);
    if (!ctx) return;
    try {
      // Gentle resonant arrival settle ping
      this.playResonantVoice({
        type: 'sine',
        freq: 659.25,
        endFreq: 659.25,
        attack: 0.006,
        duration: 0.32,
        volume: 0.048,
      });
      this.playResonantVoice({
        type: 'triangle',
        freq: 987.77,
        endFreq: 1046.5,
        attack: 0.01,
        duration: 0.28,
        volume: 0.032,
        cutoff: 3000,
        delay: 0.045,
      });
    } catch {
      // ignore
    }
  }

  public authFailureRewind(runId = 0) {
    this.stopAuthWarpBed(0.04);
    if (runId > 0 && this.authOutcomeCueRunId === runId) return;
    if (runId > 0) this.authOutcomeCueRunId = runId;
    const ctx = this.ensureRunningAuthAudioContext(false);
    if (!ctx) return;
    try {
      // Soft descending pitch rewind
      this.playResonantVoice({
        type: 'triangle',
        freq: 480,
        endFreq: 175,
        attack: 0.01,
        duration: 0.34,
        volume: 0.056,
        cutoff: 1600,
      });
      this.playResonantVoice({
        type: 'sine',
        freq: 360,
        endFreq: 130,
        attack: 0.012,
        duration: 0.32,
        volume: 0.04,
        delay: 0.04,
      });
      // Soft low error thud
      this.playResonantVoice({
        type: 'sine',
        freq: 112,
        endFreq: 56,
        attack: 0.005,
        duration: 0.16,
        volume: 0.064,
        delay: 0.18,
      });
    } catch {
      // ignore
    }
  }

  public stopAllAuthTransitionAudio() {
    this.stopAuthWarpBed(0);
  }

  public worldShutterClose(isExit = false) {
    const ctx = this.ensureRunningAuthAudioContext(false);
    if (!ctx) return;
    try {
      this.playNoiseGrain({
        noiseType: 'pink',
        filterType: 'bandpass',
        freq: isExit ? 720 : 620,
        endFreq: 240,
        q: 1.6,
        attack: 0.01,
        duration: isExit ? 0.14 : 0.2,
        volume: 0.024,
      });
      this.playResonantVoice({
        type: 'triangle',
        freq: isExit ? 310 : 260,
        endFreq: 118,
        attack: 0.008,
        duration: isExit ? 0.16 : 0.22,
        volume: 0.05,
        cutoff: 1200,
      });
    } catch {
      // ignore
    }
  }

  public worldShutterReadyPulse() {
    const ctx = this.ensureRunningAuthAudioContext(false);
    if (!ctx) return;
    try {
      this.playResonantVoice({
        type: 'sine',
        freq: 523.25,
        endFreq: 659.25,
        attack: 0.006,
        duration: 0.12,
        volume: 0.042,
      });
    } catch {
      // ignore
    }
  }

  public worldShutterOpen(isExit = false) {
    const ctx = this.ensureRunningAuthAudioContext(false);
    if (!ctx) return;
    try {
      this.playNoiseGrain({
        noiseType: 'pink',
        filterType: 'bandpass',
        freq: 280,
        endFreq: isExit ? 920 : 1120,
        q: 1.5,
        attack: 0.01,
        duration: isExit ? 0.16 : 0.22,
        volume: 0.022,
      });
      this.playResonantVoice({
        type: 'sine',
        freq: isExit ? 392 : 440,
        endFreq: isExit ? 587.33 : 659.25,
        attack: 0.01,
        duration: isExit ? 0.18 : 0.24,
        volume: 0.048,
      });
    } catch {
      // ignore
    }
  }

  // ============================================================================
  // 4. BACKGROUND MUSIC REMOVED (ALL SFX VOICES PRESERVED)
  // ============================================================================

  public startMenuTheme() {
    this.stopAllThemes();
  }

  public startWorldTheme() {
    this.stopAllThemes();
  }

  public stopMenuTheme() {
    this.stopAllThemes();
  }

  public stopAllThemes() {
    if (this.themeTimer !== null) {
      clearInterval(this.themeTimer);
      this.themeTimer = null;
    }
    this.currentTheme = 'none';
    this.themeStep = 0;
  }
}

export const soundEngine = new SoundEngine();

export function createFishingAudioHooks(options?: {
  haptics?: {
    trigger: (
      event:
        | 'hookStrike'
        | 'dazeEntry'
        | 'reelTick'
        | 'reelerOverspeed'
        | 'lowTension'
        | 'escapeSnap'
    ) => boolean;
    trackAcceptedReelTravel: (acceptedDeltaRad: number) => boolean;
    resetEncounter: () => void;
    cancelAll: () => void;
  };
  maxAngularSpeedRad?: () => number;
}) {
  const haptics = options?.haptics;
  return {
    onCastStart: () => {
      haptics?.resetEncounter();
      soundEngine.castRod();
    },
    onWaitLoopStart: () => {
      soundEngine.startFishingWaitLoop();
    },
    onWaitLoopStop: () => {
      soundEngine.stopFishingWaitLoop();
    },
    onStrikeAppear: () => {
      soundEngine.fishingStrikeAlert();
    },
    onHookSuccess: (payload?: { kind?: 'fish' | 'instant_item' }) => {
      if (payload?.kind !== 'instant_item') {
        haptics?.trigger('hookStrike');
      }
      soundEngine.fishingHookSet();
    },
    onLureStolen: () => {
      haptics?.cancelAll();
      soundEngine.fishingLureStolen();
    },
    onWaterGlide: (info: { speedRatio: number }) => {
      soundEngine.fishingWaterGlide(info.speedRatio);
    },
    onReelStateChange: (info: {
      overlapping: boolean;
      stress: number;
      fishRunActive: boolean;
      catchProgress: number;
      lineTensionRatio?: number;
    }) => {
      soundEngine.fishingReelRattle(info.overlapping, info.stress, info.fishRunActive);
      if (
        !info.overlapping &&
        typeof info.lineTensionRatio === 'number' &&
        info.lineTensionRatio <= 0.25 &&
        info.lineTensionRatio > 0
      ) {
        haptics?.trigger('lowTension');
      }
    },
    onFishRunStart: () => {
      soundEngine.fishingFishRunStart();
    },
    onDazeStart: () => {
      haptics?.trigger('dazeEntry');
      soundEngine.fishingDazeStart();
    },
    onDazeEnd: () => {
      soundEngine.fishingDazeEnd();
    },
    onReelerDamage: (info: {
      damageDealt: number;
      fishHealthRatio: number;
      speedMultiplier: number;
      angularSpeedRad: number;
      acceptedDeltaRad?: number;
    }) => {
      const cap = options?.maxAngularSpeedRad?.() ?? 9.4248;
      const normalizedSpeed = cap > 0
        ? Math.max(0, Math.min(1, info.angularSpeedRad / cap))
        : Math.max(0, Math.min(1, (info.speedMultiplier - 0.7) / 0.85));
      soundEngine.fishingReelerClick(normalizedSpeed);
      if (typeof info.acceptedDeltaRad === 'number' && info.acceptedDeltaRad > 0) {
        haptics?.trackAcceptedReelTravel(info.acceptedDeltaRad);
      }
    },
    onReelerOverspeed: (info: { overSpeedRatio: number; lagDeltaRad: number }) => {
      soundEngine.fishingReelerRatchet(info.overSpeedRatio);
      haptics?.trigger('reelerOverspeed');
    },
    onLineSnapOrEscape: () => {
      haptics?.trigger('escapeSnap');
      soundEngine.fishingEscapeSplash();
    },
    onLandReady: () => {
      soundEngine.fishingLandReady();
    },
    onCatchLanded: () => {
      haptics?.cancelAll();
      soundEngine.fishingCatchFanfare();
    },
  };
}


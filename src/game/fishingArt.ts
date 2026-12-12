import { CATALOG, type ItemDefinition } from './catalog.ts';

/**
 * 32x32 High-Definition Procedural Pixel-Art Engine for:
 * - 12 Depth-Matched Fishing Baits & Lures (IDs 240..251) with multi-layered shading & specular highlights
 * - 20 Real-World Depth-Zoned Fish Species (IDs 260..279) with iridescent scale lattice, gill plates & fin rays
 * - Default Generated Mystery Fish swimmer sprite (keeps species secret during active fishing)
 * - Custom Pixel-Art Minigame UI Component Artwork (Aquatic Sonar Track, Capture Reticle, Reel Gear, Trophy Crest)
 */

function r(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function drawScaleLattice32(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  highlightColor: string,
  shadowColor: string
): void {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      const phase = (px + py * 2) % 4;
      if (phase === 0) {
        r(ctx, px, py, 1, 1, highlightColor);
      } else if (phase === 2 && (py - y) % 2 === 1) {
        r(ctx, px, py, 1, 1, shadowColor);
      }
    }
  }
}

function drawForkedTailRays32(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  finColor: string,
  rayHighlight: string,
  rayShadow: string
): void {
  const midY = y + Math.floor(h / 2);
  // Upper & lower tail lobes
  r(ctx, x, y, 3, Math.max(2, Math.floor(h * 0.38)), finColor);
  r(ctx, x, y + h - Math.max(2, Math.floor(h * 0.38)), 3, Math.max(2, Math.floor(h * 0.38)), finColor);
  r(ctx, x + 2, y + 1, 3, h - 2, finColor);
  r(ctx, x + 4, y + 2, 2, Math.max(2, h - 4), rayShadow);
  // Fin ray striations
  r(ctx, x + 1, y + 1, 3, 1, rayHighlight);
  r(ctx, x + 1, y + h - 2, 3, 1, rayHighlight);
  r(ctx, x + 2, midY, 2, 1, rayShadow);
}

function drawGlossyEye32(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  irisColor = '#fde047'
): void {
  r(ctx, x, y, 3, 3, irisColor);
  r(ctx, x + 1, y + 1, 2, 2, '#090d16');
  r(ctx, x + 1, y, 1, 1, '#ffffff');
}

function applyCrispOutline32(ctx: CanvasRenderingContext2D, outlineRgb: [number, number, number] = [18, 25, 38]): void {
  const imgData = ctx.getImageData(0, 0, 32, 32);
  const src = new Uint8ClampedArray(imgData.data);
  const dst = imgData.data;
  for (let y = 1; y < 31; y++) {
    for (let x = 1; x < 31; x++) {
      const idx = (y * 32 + x) * 4;
      if (src[idx + 3] > 40) continue;
      // Ignore the top-left depth badge corner (0..7, 0..7)
      if (x <= 7 && y <= 7) continue;
      const hasOpaqueNeighbor =
        src[((y - 1) * 32 + x) * 4 + 3] > 180 ||
        src[((y + 1) * 32 + x) * 4 + 3] > 180 ||
        src[(y * 32 + (x - 1)) * 4 + 3] > 180 ||
        src[(y * 32 + (x + 1)) * 4 + 3] > 180;
      if (hasOpaqueNeighbor) {
        dst[idx] = outlineRgb[0];
        dst[idx + 1] = outlineRgb[1];
        dst[idx + 2] = outlineRgb[2];
        dst[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

function drawBaitArt32(ctx: CanvasRenderingContext2D, itemId: number, def?: ItemDefinition): boolean {
  if (itemId < 240 || itemId > 251) return false;
  const idx = itemId - 240;
  const depth = Math.floor(idx / 2) + 1;
  const isUpgraded = idx % 2 === 1;
  const primary = def?.colorPrimary ?? '#22c55e';
  const secondary = def?.colorSecondary ?? '#14532d';
  const accent = def?.colorAccent ?? '#fde047';

  // Carbon-steel fishing hook, swivel eyelet & metallic specular line tie
  r(ctx, 21, 3, 3, 2, '#94a3b8');
  r(ctx, 22, 3, 1, 1, '#ffffff');
  r(ctx, 21, 5, 2, 5, '#cbd5e1');
  r(ctx, 22, 5, 1, 4, '#f8fafc');
  r(ctx, 19, 9, 3, 2, '#64748b');

  if (!isUpgraded) {
    // Detailed Organic / Live Bait textures with segmented annuli, wet sheen & barb tip
    switch (itemId) {
      case 240: {
        // D1 Earthworm: segmented crimson nightcrawler with swollen clitellum & wet specular dots
        r(ctx, 7, 17, 15, 5, '#991b1b');
        r(ctx, 8, 16, 13, 4, '#dc2626');
        r(ctx, 9, 12, 12, 5, '#ef4444');
        r(ctx, 11, 9, 8, 4, '#f87171');
        // Clitellum saddle ring
        r(ctx, 12, 11, 5, 3, '#fda4af');
        r(ctx, 13, 11, 3, 1, '#ffe4e6');
        // Segmented worm annuli rings
        for (let sx = 8; sx <= 20; sx += 2) {
          r(ctx, sx, 17, 1, 3, '#7f1d1d');
          r(ctx, sx + 1, 16, 1, 1, '#fecaca');
        }
        r(ctx, 8, 21, 12, 3, '#7f1d1d');
        r(ctx, 6, 18, 3, 4, '#ef4444');
        r(ctx, 7, 18, 1, 1, '#ffffff');
        // Emerging steel hook barb
        r(ctx, 17, 23, 3, 2, '#e2e8f0');
        r(ctx, 19, 22, 1, 2, '#ffffff');
        break;
      }
      case 242: {
        // D2 Creek Chub / Minnow Cut-Bait: shimmering scaled baitfish on jig head
        r(ctx, 18, 9, 5, 5, '#ef4444'); // Painted lead jig head
        r(ctx, 19, 10, 3, 3, '#fef08a');
        r(ctx, 20, 11, 1, 1, '#090d16');
        r(ctx, 7, 12, 13, 8, '#f97316');
        r(ctx, 8, 11, 11, 3, '#ea580c');
        r(ctx, 8, 17, 11, 3, '#fed7aa');
        drawScaleLattice32(ctx, 9, 13, 9, 4, '#ffedd5', '#c2410c');
        // Forked minnow tail
        r(ctx, 4, 11, 4, 3, '#fb923c');
        r(ctx, 4, 17, 4, 3, '#fb923c');
        r(ctx, 6, 14, 2, 3, '#ea580c');
        // Jig hook bend
        r(ctx, 13, 20, 5, 3, '#cbd5e1');
        r(ctx, 11, 21, 3, 2, '#ffffff');
        break;
      }
      case 244: {
        // D3 Sand Shrimp Bait: translucentsegmented carapace, pink pleopods & whiskered rostrum
        r(ctx, 10, 8, 11, 12, '#cbd5e1');
        r(ctx, 11, 9, 9, 10, '#f1f5f9');
        // Segmented shrimp shell bands
        for (let sy = 10; sy <= 18; sy += 2) {
          r(ctx, 11, sy, 9, 1, '#f472b6');
          r(ctx, 13, sy - 1, 5, 1, '#ffffff');
        }
        // Stalked compound eye & long coral antennae
        r(ctx, 19, 9, 2, 2, '#090d16');
        r(ctx, 21, 7, 5, 1, '#fb7185');
        r(ctx, 22, 10, 4, 1, '#fda4af');
        // Swimmerets & tail fan
        r(ctx, 9, 20, 3, 6, '#fda4af');
        r(ctx, 13, 20, 3, 7, '#f8fafc');
        r(ctx, 17, 20, 3, 5, '#cbd5e1');
        break;
      }
      case 246: {
        // D4 Squid Strip Bait: iridescent cyan mantle ribbon with suction-cup tentacles
        r(ctx, 8, 10, 14, 9, '#0891b2');
        r(ctx, 9, 11, 12, 7, '#22d3ee');
        drawScaleLattice32(ctx, 10, 12, 10, 5, '#cffafe', '#0e7490');
        r(ctx, 11, 13, 8, 2, '#ffffff');
        // Trailing squid tentacles with suction cup dots
        r(ctx, 4, 13, 5, 2, '#06b6d4');
        r(ctx, 3, 16, 6, 2, '#22d3ee');
        r(ctx, 5, 19, 5, 2, '#0891b2');
        r(ctx, 4, 16, 1, 1, '#ffffff');
        r(ctx, 6, 17, 1, 1, '#ffffff');
        r(ctx, 19, 12, 2, 2, '#090d16');
        break;
      }
      case 248: {
        // D5 Lantern Grub Bait: bioluminescent magenta deep-sea larva with glowing photophore rings
        r(ctx, 7, 11, 15, 9, '#9d174d');
        r(ctx, 8, 12, 13, 7, '#ec4899');
        for (let gx = 9; gx <= 19; gx += 3) {
          r(ctx, gx, 12, 1, 7, '#be185d');
          r(ctx, gx + 1, 13, 1, 2, '#fbcfe8');
          r(ctx, gx + 1, 16, 1, 2, '#38bdf8'); // Bioluminescent photophore node
        }
        drawGlossyEye32(ctx, 18, 11, '#fde047');
        r(ctx, 6, 20, 11, 3, '#f472b6');
        r(ctx, 21, 9, 5, 1, '#7dd3fc');
        break;
      }
      case 250:
      default: {
        // D6 Viperfish Chunk Bait: abyssal violet-crimson fillet with glowing photophore strip & bone spine
        r(ctx, 9, 8, 13, 16, '#4c0519');
        r(ctx, 10, 9, 11, 14, '#be123c');
        drawScaleLattice32(ctx, 11, 10, 9, 12, '#f43f5e', '#881337');
        // Exposed silver vertebra & glowing biolume core
        r(ctx, 13, 11, 5, 9, '#f472b6');
        r(ctx, 14, 12, 3, 6, '#38bdf8');
        r(ctx, 15, 13, 1, 4, '#ffffff');
        r(ctx, 13, 7, 6, 2, '#e2e8f0');
        break;
      }
    }
  } else {
    // Crafted Upgraded Lures (241, 243, 245, 247, 249, 251): metallic scale foil, diving bill & twin treble hooks
    r(ctx, 7, 11, 16, 9, secondary);
    r(ctx, 8, 10, 14, 8, primary);
    drawScaleLattice32(ctx, 9, 11, 11, 6, accent, secondary);
    // Holographic lateral prism stripe
    r(ctx, 9, 13, 11, 2, accent);
    r(ctx, 11, 12, 7, 1, '#ffffff');

    // Depth-specific dorsal fin / spinner blade hardware
    if (depth >= 5) {
      // Abyssal plasma dorsal crest
      r(ctx, 10, 7, 9, 3, accent);
      r(ctx, 12, 8, 5, 1, '#ffffff');
      r(ctx, 11, 18, 8, 2, '#38bdf8');
    } else if (depth >= 3) {
      // Metallic dorsal fin & gill flash
      r(ctx, 11, 8, 7, 2, accent);
      r(ctx, 17, 12, 1, 5, '#fca5a5');
    } else {
      // Fluted willow spinner blade above body
      r(ctx, 11, 7, 7, 2, '#fde047');
      r(ctx, 13, 7, 3, 1, '#ffffff');
    }

    // Polycarbonate diving lip
    r(ctx, 22, 15, 6, 3, '#bae6fd');
    r(ctx, 23, 16, 4, 1, '#ffffff');

    // 3D holographic lure eye
    drawGlossyEye32(ctx, 19, 11, '#fef08a');

    // Tinsel & marabou tail dress
    r(ctx, 2, 10, 6, 2, accent);
    r(ctx, 2, 13, 6, 3, primary);
    r(ctx, 3, 14, 4, 1, '#ffffff');
    r(ctx, 2, 17, 6, 2, accent);

    // Belly & tail carbon-steel treble hooks
    r(ctx, 13, 19, 2, 5, '#cbd5e1');
    r(ctx, 10, 23, 3, 2, '#f8fafc');
    r(ctx, 15, 23, 3, 2, '#f8fafc');
    r(ctx, 13, 24, 2, 2, '#94a3b8');
  }

  applyCrispOutline32(ctx);

  // Depth corner badge dot (D1-D6 color-coded)
  const depthColors = ['#4ade80', '#38bdf8', '#2563eb', '#a855f7', '#ec4899', '#facc15'];
  r(ctx, 1, 1, 7, 7, '#090d16');
  r(ctx, 2, 2, 5, 5, depthColors[Math.min(5, Math.max(0, depth - 1))]);
  r(ctx, 2, 2, 2, 2, '#ffffff');
  return true;
}

interface FishVisualSpec {
  shape:
    | 'panfish'
    | 'torpedo'
    | 'flat'
    | 'billfish'
    | 'ribbon'
    | 'angler'
    | 'blob'
    | 'squid'
    | 'shark'
    | 'coelacanth';
  back: string;
  body: string;
  belly: string;
  fin: string;
  scaleHi: string;
  scaleLo: string;
  stripe?: string;
  glow?: string;
}

const FISH_VISUALS: Record<number, FishVisualSpec> = {
  // === SHALLOW WATER SET (260..270) ===
  260: {
    shape: 'panfish',
    back: '#0f766e',
    body: '#14b8a6',
    belly: '#fb923c',
    fin: '#115e59',
    scaleHi: '#5eead4',
    scaleLo: '#134e4a',
    stripe: '#042f2e',
  }, // Bluegill Sunfish
  261: {
    shape: 'torpedo',
    back: '#3f6212',
    body: '#eab308',
    belly: '#fef08a',
    fin: '#ea580c',
    scaleHi: '#fde047',
    scaleLo: '#a16207',
    stripe: '#365314',
  }, // Yellow Perch
  262: {
    shape: 'torpedo',
    back: '#3f6212',
    body: '#a3e635',
    belly: '#fef9c3',
    fin: '#65a30d',
    scaleHi: '#d9f99d',
    scaleLo: '#365314',
    stripe: '#1a2e05',
  }, // Creek Chub
  263: {
    shape: 'torpedo',
    back: '#0369a1',
    body: '#38bdf8',
    belly: '#f0f9ff',
    fin: '#0284c7',
    scaleHi: '#bae6fd',
    scaleLo: '#0c4a6e',
    stripe: '#e0f2fe',
  }, // Brook Silverside
  264: {
    shape: 'torpedo',
    back: '#15803d',
    body: '#94a3b8',
    belly: '#f8fafc',
    fin: '#475569',
    scaleHi: '#e2e8f0',
    scaleLo: '#475569',
    stripe: '#f43f5e',
  }, // Rainbow Trout
  265: {
    shape: 'torpedo',
    back: '#14532d',
    body: '#22c55e',
    belly: '#dcfce7',
    fin: '#15803d',
    scaleHi: '#86efac',
    scaleLo: '#166534',
    stripe: '#052e16',
  }, // Spotted Bass
  266: {
    shape: 'panfish',
    back: '#78350f',
    body: '#f59e0b',
    belly: '#fef3c7',
    fin: '#dc2626',
    scaleHi: '#fde68a',
    scaleLo: '#92400e',
    stripe: '#ef4444',
  }, // Redear Sunfish
  267: {
    shape: 'torpedo',
    back: '#1a2e05',
    body: '#65a30d',
    belly: '#fef9c3',
    fin: '#a16207',
    scaleHi: '#bef264',
    scaleLo: '#365314',
    stripe: '#fde047',
  }, // Northern Pike
  268: {
    shape: 'torpedo',
    back: '#1e293b',
    body: '#64748b',
    belly: '#e2e8f0',
    fin: '#334155',
    scaleHi: '#94a3b8',
    scaleLo: '#0f172a',
    stripe: '#cbd5e1',
  }, // Channel Catfish
  269: {
    shape: 'torpedo',
    back: '#a16207',
    body: '#facc15',
    belly: '#fef9c3',
    fin: '#ea580c',
    scaleHi: '#fef08a',
    scaleLo: '#854d0e',
    stripe: '#dc2626',
  }, // Golden Dorado
  270: {
    shape: 'ribbon',
    back: '#1e293b',
    body: '#dc2626',
    belly: '#fca5a5',
    fin: '#991b1b',
    scaleHi: '#f87171',
    scaleLo: '#450a0a',
    stripe: '#fef08a',
  }, // Arapaima Gigas

  // === OCEAN WATER SET (271..279) ===
  271: {
    shape: 'torpedo',
    back: '#0369a1',
    body: '#0ea5e9',
    belly: '#f0f9ff',
    fin: '#0284c7',
    scaleHi: '#7dd3fc',
    scaleLo: '#0c4a6e',
    stripe: '#082f49',
  }, // Atlantic Mackerel
  272: {
    shape: 'torpedo',
    back: '#1e293b',
    body: '#94a3b8',
    belly: '#ffffff',
    fin: '#475569',
    scaleHi: '#e2e8f0',
    scaleLo: '#334155',
    stripe: '#cbd5e1',
  }, // Silver Herring
  273: {
    shape: 'torpedo',
    back: '#0c4a6e',
    body: '#38bdf8',
    belly: '#e0f2fe',
    fin: '#0369a1',
    scaleHi: '#bae6fd',
    scaleLo: '#082f49',
    stripe: '#0f172a',
  }, // Pacific Sardine
  274: {
    shape: 'panfish',
    back: '#1e3a8a',
    body: '#2563eb',
    belly: '#fef08a',
    fin: '#eab308',
    scaleHi: '#93c5fd',
    scaleLo: '#172554',
    stripe: '#facc15',
  }, // Blue Runner Jack
  275: {
    shape: 'panfish',
    back: '#991b1b',
    body: '#ef4444',
    belly: '#fecaca',
    fin: '#dc2626',
    scaleHi: '#fca5a5',
    scaleLo: '#7f1d1d',
    stripe: '#fee2e2',
  }, // Red Snapper
  276: {
    shape: 'torpedo',
    back: '#0284c7',
    body: '#22c55e',
    belly: '#fde047',
    fin: '#0ea5e9',
    scaleHi: '#86efac',
    scaleLo: '#15803d',
    stripe: '#facc15',
  }, // Mahi-Mahi
  277: {
    shape: 'torpedo',
    back: '#1e3a8a',
    body: '#3b82f6',
    belly: '#f8fafc',
    fin: '#facc15',
    scaleHi: '#93c5fd',
    scaleLo: '#1d4ed8',
    stripe: '#fde047',
  }, // Yellowfin Tuna
  278: {
    shape: 'billfish',
    back: '#1e293b',
    body: '#38bdf8',
    belly: '#e0f2fe',
    fin: '#0284c7',
    scaleHi: '#bae6fd',
    scaleLo: '#0c4a6e',
    stripe: '#ffffff',
  }, // Swordfish
  279: {
    shape: 'billfish',
    back: '#172554',
    body: '#1d4ed8',
    belly: '#dbeafe',
    fin: '#38bdf8',
    scaleHi: '#60a5fa',
    scaleLo: '#1e3a8a',
    stripe: '#fde047',
  }, // Blue Marlin

  // === DARKDEPTH WATER SET (280..286) ===
  280: {
    shape: 'torpedo',
    back: '#09090b',
    body: '#3f3f46',
    belly: '#d4d4d8',
    fin: '#27272a',
    scaleHi: '#71717a',
    scaleLo: '#18181b',
    stripe: '#a1a1aa',
  }, // Sablefish
  281: {
    shape: 'angler',
    back: '#1c1917',
    body: '#44403c',
    belly: '#78716c',
    fin: '#292524',
    scaleHi: '#a8a29e',
    scaleLo: '#0c0a09',
    stripe: '#fef08a',
  }, // Fangtooth
  282: {
    shape: 'angler',
    back: '#09090b',
    body: '#1e1b4b',
    belly: '#312e81',
    fin: '#1e293b',
    scaleHi: '#6366f1',
    scaleLo: '#0f172a',
    stripe: '#a5b4fc',
  }, // Black Swallower
  283: {
    shape: 'blob',
    back: '#db2777',
    body: '#f9a8d4',
    belly: '#fdf2f8',
    fin: '#f472b6',
    scaleHi: '#fce7f3',
    scaleLo: '#be185d',
    stripe: '#9d174d',
  }, // Blobfish
  284: {
    shape: 'angler',
    back: '#1f1224',
    body: '#4c1d95',
    belly: '#6b21a8',
    fin: '#2e1065',
    scaleHi: '#a855f7',
    scaleLo: '#1e1b4b',
    glow: '#38bdf8',
  }, // Deep-Sea Anglerfish
  285: {
    shape: 'squid',
    back: '#4c0519',
    body: '#be123c',
    belly: '#881337',
    fin: '#e11d48',
    scaleHi: '#fb7185',
    scaleLo: '#4c0519',
    glow: '#38bdf8',
  }, // Vampire Squid
  286: {
    shape: 'coelacanth',
    back: '#172554',
    body: '#2563eb',
    belly: '#60a5fa',
    fin: '#1d4ed8',
    scaleHi: '#93c5fd',
    scaleLo: '#1e3a8a',
    stripe: '#ffffff',
  }, // Coelacanth
};

function drawFishArt32(ctx: CanvasRenderingContext2D, itemId: number): boolean {
  const spec = FISH_VISUALS[itemId];
  if (!spec) return false;

  switch (spec.shape) {
    case 'panfish': {
      // Deep-bodied sunfish, Red Snapper, Opah with rayed spiny dorsal, scale lattice & gill plate
      drawForkedTailRays32(ctx, 2, 11, 10, spec.fin, spec.scaleHi, spec.scaleLo);
      r(ctx, 6, 13, 3, 6, spec.body);
      // Spiny & soft dorsal fin rays
      r(ctx, 10, 4, 10, 4, spec.fin);
      for (let fx = 11; fx <= 19; fx += 2) {
        r(ctx, fx, 4, 1, 3, spec.scaleHi);
      }
      // Ventral & anal fins
      r(ctx, 11, 23, 8, 3, spec.fin);
      r(ctx, 12, 24, 5, 1, spec.scaleHi);
      // Rounded discoid body
      r(ctx, 8, 8, 17, 15, spec.body);
      r(ctx, 10, 7, 13, 3, spec.back);
      r(ctx, 10, 20, 13, 3, spec.belly);
      // Scale lattice texture
      drawScaleLattice32(ctx, 9, 10, 13, 10, spec.scaleHi, spec.scaleLo);
      // Species markings
      if (itemId === 270) {
        // Opah white starry speckles
        const stars = [
          [10, 12],
          [13, 15],
          [15, 11],
          [17, 17],
          [12, 18],
          [18, 14],
        ];
        for (const [sx, sy] of stars) r(ctx, sx, sy, 1, 1, '#ffffff');
      } else if (spec.stripe) {
        r(ctx, 11, 10, 1, 9, spec.stripe);
        r(ctx, 14, 10, 1, 9, spec.stripe);
        r(ctx, 17, 11, 1, 7, spec.stripe);
      }
      // Operculum gill curve & bluegill ear flap
      r(ctx, 19, 11, 1, 8, spec.scaleLo);
      if (itemId === 260) {
        r(ctx, 18, 13, 2, 3, '#090d16'); // Iconic dark bluegill opercular flap
      }
      // Pectoral fin
      r(ctx, 15, 16, 4, 3, spec.fin);
      r(ctx, 16, 16, 2, 1, spec.scaleHi);
      // Specular dorsal highlight & eye
      r(ctx, 12, 8, 8, 1, '#ffffff');
      drawGlossyEye32(ctx, 21, 11, itemId === 264 ? '#fca5a5' : '#fef08a');
      break;
    }
    case 'flat': {
      // Pacific Halibut: diamond seabed flatfish with mottled camouflage & fringed fin rays
      drawForkedTailRays32(ctx, 2, 12, 8, spec.fin, spec.scaleHi, spec.scaleLo);
      // Fringed dorsal & ventral fin skirts
      r(ctx, 9, 5, 14, 4, spec.fin);
      r(ctx, 9, 23, 14, 4, spec.fin);
      for (let fx = 10; fx <= 22; fx += 2) {
        r(ctx, fx, 5, 1, 3, spec.scaleHi);
        r(ctx, fx, 24, 1, 2, spec.scaleHi);
      }
      // Wide diamond torso
      r(ctx, 6, 9, 20, 14, spec.body);
      r(ctx, 9, 8, 14, 3, spec.back);
      r(ctx, 9, 21, 14, 2, spec.belly);
      drawScaleLattice32(ctx, 8, 10, 15, 11, spec.scaleHi, spec.scaleLo);
      // Mottled seabed camouflage patches
      r(ctx, 10, 11, 3, 2, spec.back);
      r(ctx, 15, 16, 3, 2, spec.back);
      r(ctx, 13, 13, 2, 2, spec.stripe ?? '#fde68a');
      r(ctx, 17, 11, 2, 2, spec.stripe ?? '#fde68a');
      // Curved lateral line
      r(ctx, 8, 15, 12, 1, '#fef3c7');
      // Twin right-side migrated flatfish eyes
      drawGlossyEye32(ctx, 21, 10, '#fef08a');
      drawGlossyEye32(ctx, 22, 15, '#fef08a');
      break;
    }
    case 'billfish': {
      // Swordfish: high crescent sail dorsal, lunate tail, metallic sapphire flank & long ivory rostrum bill
      // Lunate crescent tail
      r(ctx, 2, 8, 3, 5, spec.fin);
      r(ctx, 2, 19, 3, 5, spec.fin);
      r(ctx, 4, 11, 3, 10, spec.fin);
      r(ctx, 3, 9, 1, 3, spec.scaleHi);
      r(ctx, 3, 20, 1, 3, spec.scaleHi);
      // Tall crescent dorsal sail
      r(ctx, 10, 4, 3, 4, spec.fin);
      r(ctx, 11, 7, 5, 6, spec.fin);
      r(ctx, 11, 5, 1, 6, spec.scaleHi);
      // Swept pelvic fins
      r(ctx, 12, 20, 3, 5, spec.fin);
      // Streamlined billfish fuselage
      r(ctx, 6, 12, 16, 8, spec.body);
      r(ctx, 7, 11, 14, 3, spec.back);
      r(ctx, 8, 18, 13, 2, spec.belly);
      drawScaleLattice32(ctx, 8, 13, 12, 5, spec.scaleHi, spec.scaleLo);
      r(ctx, 9, 12, 10, 1, '#ffffff');
      // Long tapered sword rostrum
      r(ctx, 22, 14, 9, 2, '#cbd5e1');
      r(ctx, 23, 14, 8, 1, '#ffffff');
      drawGlossyEye32(ctx, 19, 13, '#bae6fd');
      break;
    }
    case 'ribbon': {
      // Giant Oarfish: undulating chrome-silver serpent with full crimson dorsal ribbon & tall crown crest
      // Crimson dorsal fin running full length
      r(ctx, 3, 15, 7, 2, spec.fin);
      r(ctx, 9, 11, 8, 2, spec.fin);
      r(ctx, 16, 8, 7, 2, spec.fin);
      // Crown cockscomb crest plumes
      r(ctx, 21, 3, 2, 6, spec.fin);
      r(ctx, 23, 4, 2, 5, '#f87171');
      r(ctx, 25, 5, 2, 4, spec.fin);
      // Undulating metallic ribbon body
      r(ctx, 2, 17, 8, 4, spec.body);
      r(ctx, 8, 13, 9, 5, spec.body);
      r(ctx, 15, 10, 11, 6, spec.body);
      drawScaleLattice32(ctx, 3, 17, 7, 3, spec.scaleHi, spec.scaleLo);
      drawScaleLattice32(ctx, 9, 13, 8, 4, spec.scaleHi, spec.scaleLo);
      drawScaleLattice32(ctx, 16, 10, 9, 5, spec.scaleHi, spec.scaleLo);
      // Specular belly & cyan mesopelagic spots
      r(ctx, 16, 15, 9, 1, spec.belly);
      r(ctx, 11, 15, 1, 1, '#38bdf8');
      r(ctx, 15, 12, 1, 1, '#38bdf8');
      r(ctx, 19, 12, 1, 1, '#38bdf8');
      drawGlossyEye32(ctx, 22, 11, '#fde047');
      break;
    }
    case 'angler': {
      // Deep-Sea Anglerfish (275), Fangtooth (273), Black Swallower (274)
      drawForkedTailRays32(ctx, 2, 12, 8, spec.fin, spec.scaleHi, spec.scaleLo);
      r(ctx, 7, 9, 17, 14, spec.body);
      r(ctx, 9, 8, 14, 3, spec.back);
      r(ctx, 10, 20, 13, 4, spec.belly);
      drawScaleLattice32(ctx, 8, 10, 13, 11, spec.scaleHi, spec.scaleLo);
      // Spiky abyssal dorsal rays
      r(ctx, 11, 6, 7, 3, spec.fin);
      r(ctx, 12, 5, 1, 2, spec.scaleHi);
      r(ctx, 15, 5, 1, 2, spec.scaleHi);
      // Cavernous jaw & interlocking translucent fangs
      r(ctx, 20, 16, 6, 6, '#090d16');
      r(ctx, 20, 16, 1, 3, '#ffffff');
      r(ctx, 22, 16, 1, 2, '#e2e8f0');
      r(ctx, 24, 16, 1, 3, '#ffffff');
      r(ctx, 21, 19, 1, 3, '#ffffff');
      r(ctx, 23, 20, 1, 2, '#e2e8f0');
      r(ctx, 25, 19, 1, 3, '#ffffff');
      drawGlossyEye32(ctx, 18, 10, spec.glow ? '#7dd3fc' : '#fde047');
      // Arched bioluminescent illicium stalk & glowing esca lantern
      if (spec.glow) {
        r(ctx, 20, 5, 2, 4, '#94a3b8');
        r(ctx, 22, 4, 5, 2, '#cbd5e1');
        r(ctx, 25, 6, 5, 5, spec.glow);
        r(ctx, 26, 7, 3, 3, '#bae6fd');
        r(ctx, 27, 8, 1, 1, '#ffffff');
      } else if (itemId === 274) {
        // Black Swallower glowing violet-cyan belly photophores
        r(ctx, 12, 22, 8, 1, '#38bdf8');
      }
      break;
    }
    case 'blob': {
      // Gelatinous Blobfish with wet skin folds, bulbous nose & expressive frown
      r(ctx, 3, 15, 5, 6, spec.fin);
      r(ctx, 7, 9, 19, 14, spec.body);
      r(ctx, 9, 7, 15, 4, spec.back);
      r(ctx, 8, 21, 17, 3, spec.belly);
      drawScaleLattice32(ctx, 9, 10, 13, 10, spec.scaleHi, spec.scaleLo);
      // Glossy wet skin highlights
      r(ctx, 11, 8, 8, 1, '#ffffff');
      r(ctx, 13, 10, 5, 1, '#fce7f3');
      // Droopy bulbous nose
      r(ctx, 21, 13, 6, 6, spec.back);
      r(ctx, 22, 14, 4, 4, spec.body);
      r(ctx, 23, 14, 2, 1, '#ffffff');
      // Beady deep-sea eyes & downturned frown
      drawGlossyEye32(ctx, 16, 11, '#fbcfe8');
      drawGlossyEye32(ctx, 23, 11, '#fbcfe8');
      r(ctx, 17, 19, 7, 2, spec.stripe ?? '#9d174d');
      r(ctx, 16, 20, 2, 2, spec.stripe ?? '#9d174d');
      // Soft pectoral fin lobe
      r(ctx, 12, 18, 4, 3, spec.fin);
      break;
    }
    case 'squid': {
      // Vampire Squid: velvety crimson mantle, paddle ear-fins, webbed umbrella cloak & glowing sapphire eyes
      r(ctx, 9, 5, 14, 12, spec.body);
      r(ctx, 11, 3, 10, 4, spec.back);
      drawScaleLattice32(ctx, 10, 6, 12, 10, spec.scaleHi, spec.scaleLo);
      // Paddle ear-fins
      r(ctx, 5, 7, 4, 5, spec.fin);
      r(ctx, 6, 8, 2, 2, spec.scaleHi);
      r(ctx, 23, 7, 4, 5, spec.fin);
      r(ctx, 24, 8, 2, 2, spec.scaleHi);
      // Webbed cloak & pointed tentacles with photophore tips
      r(ctx, 6, 17, 20, 6, spec.belly);
      for (const tx of [7, 11, 15, 19, 23]) {
        r(ctx, tx, 22, 2, 6, spec.body);
        r(ctx, tx, 27, 2, 1, spec.glow ?? '#38bdf8');
      }
      // Twin glowing sapphire photophore eyes
      drawGlossyEye32(ctx, 11, 11, spec.glow ?? '#38bdf8');
      drawGlossyEye32(ctx, 18, 11, spec.glow ?? '#38bdf8');
      break;
    }
    case 'shark': {
      // Frilled Shark: serpentine dark-ash body, 6 scarlet frilled gill collars & needle-toothed jaws
      r(ctx, 2, 13, 7, 6, spec.fin);
      r(ctx, 3, 14, 4, 2, spec.scaleHi);
      r(ctx, 7, 11, 19, 9, spec.body);
      r(ctx, 9, 10, 15, 3, spec.back);
      r(ctx, 10, 18, 13, 2, spec.belly);
      drawScaleLattice32(ctx, 8, 12, 14, 6, spec.scaleHi, spec.scaleLo);
      // Posterior dorsal fin
      r(ctx, 9, 8, 5, 3, spec.fin);
      // 4 Scarlet frilled gill slits
      for (const gx of [16, 18, 20, 22]) {
        r(ctx, gx, 12, 1, 7, spec.stripe ?? '#ef4444');
      }
      drawGlossyEye32(ctx, 23, 11, '#fde047');
      // Needle-toothed jaws
      r(ctx, 22, 16, 5, 3, '#090d16');
      r(ctx, 23, 16, 1, 1, '#ffffff');
      r(ctx, 25, 16, 1, 1, '#ffffff');
      r(ctx, 24, 18, 1, 1, '#ffffff');
      break;
    }
    case 'coelacanth': {
      // Coelacanth: armored sapphire cosmoid scales, white calcified blotches & 7 fleshy lobed fins
      // 3-lobed diphycercal tail
      r(ctx, 2, 10, 5, 12, spec.fin);
      r(ctx, 1, 14, 3, 4, spec.scaleHi);
      // Paired fleshy stalked lobe fins
      r(ctx, 10, 5, 5, 4, spec.fin);
      r(ctx, 11, 6, 3, 2, spec.scaleHi);
      r(ctx, 17, 5, 4, 4, spec.fin);
      r(ctx, 10, 22, 4, 4, spec.fin);
      r(ctx, 17, 22, 4, 4, spec.fin);
      // Armored torso
      r(ctx, 7, 9, 19, 13, spec.body);
      r(ctx, 9, 8, 15, 3, spec.back);
      r(ctx, 10, 20, 13, 2, spec.belly);
      drawScaleLattice32(ctx, 8, 10, 15, 10, spec.scaleHi, spec.scaleLo);
      // White calcified prehistoric cosmoid blotches
      const spots = [
        [10, 12],
        [13, 15],
        [16, 11],
        [19, 15],
        [13, 18],
        [17, 18],
      ];
      for (const [sx, sy] of spots) {
        r(ctx, sx, sy, 2, 2, '#ffffff');
      }
      r(ctx, 20, 11, 1, 8, spec.scaleLo);
      drawGlossyEye32(ctx, 22, 11, '#fde047');
      break;
    }
    case 'torpedo':
    default: {
      // Streamlined pelagic & freshwater swimmers (Perch, Rainbow Trout, Mackerel, Mahi-Mahi, Yellowfin Tuna, Cod, Sablefish)
      drawForkedTailRays32(ctx, 2, 10, 12, spec.fin, spec.scaleHi, spec.scaleLo);
      r(ctx, 6, 13, 3, 6, spec.body);
      // Rayed dorsal & ventral fins
      r(ctx, 10, 6, 8, 4, spec.fin);
      for (let fx = 11; fx <= 16; fx += 2) {
        r(ctx, fx, 6, 1, 3, spec.scaleHi);
      }
      r(ctx, 13, 21, 6, 3, spec.fin);
      // Main fuselage
      r(ctx, 7, 10, 19, 11, spec.body);
      r(ctx, 9, 8, 15, 4, spec.back);
      r(ctx, 9, 19, 15, 3, spec.belly);
      drawScaleLattice32(ctx, 8, 11, 15, 8, spec.scaleHi, spec.scaleLo);

      // Species-specific pattern overlays
      if (itemId === 261) {
        // Yellow Perch: 4 vertical forest-olive tiger bars
        for (const bx of [10, 13, 16, 19]) {
          r(ctx, bx, 9, 2, 8, spec.stripe ?? '#365314');
        }
      } else if (itemId === 262) {
        // Rainbow Trout: crimson-rose lateral stripe + black dorsal speckles
        r(ctx, 8, 14, 14, 2, '#f43f5e');
        r(ctx, 10, 10, 1, 1, '#090d16');
        r(ctx, 13, 9, 1, 1, '#090d16');
        r(ctx, 16, 10, 1, 1, '#090d16');
        r(ctx, 19, 9, 1, 1, '#090d16');
      } else if (itemId === 263) {
        // Atlantic Mackerel: diagonal dark cobalt vermiculations
        for (const mx of [9, 12, 15, 18]) {
          r(ctx, mx, 9, 1, 4, '#082f49');
          r(ctx, mx + 1, 11, 1, 3, '#082f49');
        }
      } else if (itemId === 265) {
        // Mahi-Mahi: steep bullhead forehead & cyan-gold speckles
        r(ctx, 21, 8, 5, 5, spec.body);
        r(ctx, 11, 13, 1, 1, '#0284c7');
        r(ctx, 15, 15, 1, 1, '#0284c7');
        r(ctx, 18, 12, 1, 1, '#fde047');
      } else if (itemId === 266) {
        // Yellowfin Tuna: bright golden sickle finlets along tail peduncle
        r(ctx, 7, 8, 2, 2, '#facc15');
        r(ctx, 7, 21, 2, 2, '#facc15');
      } else if (itemId === 267) {
        // Atlantic Cod: curved white lateral line & white chin barbel
        r(ctx, 8, 14, 13, 1, '#ffffff');
        r(ctx, 24, 19, 2, 3, '#ffffff');
      } else if (spec.stripe) {
        r(ctx, 9, 14, 13, 2, spec.stripe);
      }

      // Operculum gill curve, pectoral fin & specular dorsal highlight
      r(ctx, 20, 11, 1, 8, spec.scaleLo);
      r(ctx, 16, 16, 4, 2, spec.fin);
      r(ctx, 11, 9, 9, 1, '#ffffff');
      drawGlossyEye32(ctx, 22, 11, '#fef08a');
      break;
    }
  }
  applyCrispOutline32(ctx);
  return true;
}

/**
 * Draws the 32x32 Default Generated Mystery Fish silhouette used in the active Fishing Minigame track
 * so the actual fish species remains a secret until the catch is landed!
 */
export function drawMysteryFishArt32(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, 32, 32);

  // Forked abyssal-cyan tail with high-contrast sonar ray highlights
  drawForkedTailRays32(ctx, 2, 10, 12, '#0284c7', '#bae6fd', '#082f49');
  r(ctx, 6, 13, 3, 6, '#081b30');

  // Spiny dorsal & ventral sonar fins
  r(ctx, 10, 5, 9, 4, '#0369a1');
  for (let fx = 11; fx <= 17; fx += 2) {
    r(ctx, fx, 5, 1, 3, '#7dd3fc');
  }
  r(ctx, 12, 22, 6, 3, '#0369a1');
  r(ctx, 13, 23, 4, 1, '#7dd3fc');

  // Deep shadowy aquatic mystery body with crisp upper rim
  r(ctx, 7, 9, 19, 13, '#0a1f38');
  r(ctx, 9, 8, 15, 3, '#061526');
  r(ctx, 9, 20, 15, 2, '#164670');

  // Glowing cyan sonar scale lattice
  drawScaleLattice32(ctx, 8, 10, 15, 10, '#1d6699', '#061526');

  // Specular dorsal sonar rim & gill plate
  r(ctx, 10, 8, 11, 1, '#7dd3fc');
  r(ctx, 12, 9, 7, 1, '#e0f2fe');
  r(ctx, 20, 11, 1, 9, '#061526');
  r(ctx, 21, 12, 1, 7, '#38bdf8');

  // High-contrast golden "?" mystery emblem on flank
  r(ctx, 12, 11, 4, 1, '#fef08a');
  r(ctx, 15, 12, 1, 2, '#fde047');
  r(ctx, 13, 14, 2, 1, '#fde047');
  r(ctx, 13, 15, 1, 1, '#facc15');
  r(ctx, 13, 17, 1, 1, '#ffffff');

  // Glowing golden-cyan mystery eye
  r(ctx, 22, 11, 3, 3, '#38bdf8');
  r(ctx, 23, 12, 2, 2, '#fef08a');
  r(ctx, 23, 11, 1, 1, '#ffffff');

  applyCrispOutline32(ctx, [6, 14, 26]);

  // Trailing bioluminescent wake bubbles behind tail
  r(ctx, 1, 8, 2, 2, '#bae6fd');
  r(ctx, 1, 8, 1, 1, '#ffffff');
  r(ctx, 0, 21, 2, 2, '#38bdf8');
}

const fishing32TextureCache = new Map<number, HTMLCanvasElement>();
let mysteryFishDataUrlCache: string | null = null;
const waterTrackBgCache = new Map<number, string>();
let progressTrackBgCache: string | null = null;
let reelIconDataUrlCache: string | null = null;
let trophyCrestDataUrlCache: string | null = null;

export function getMysteryFishDataUrl(): string {
  if (typeof document === 'undefined') return '';
  if (mysteryFishDataUrlCache) return mysteryFishDataUrlCache;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawMysteryFishArt32(ctx);
  mysteryFishDataUrlCache = c.toDataURL('image/png');
  return mysteryFishDataUrlCache;
}

/**
 * Generates a custom 240x48 pixel-art Aquatic Sonar Track backdrop tailored to effectiveDepth (1..6),
 * complete with water wave crests, caustic light beams, seabed coral/kelp silhouettes, abyssal gradient, and sonar ruler ticks.
 */
export function getMinigameWaterTrackBgDataUrl(depth = 1): string {
  if (typeof document === 'undefined') return '';
  const clampedDepth = Math.max(1, Math.min(6, Math.round(depth || 1)));
  const cached = waterTrackBgCache.get(clampedDepth);
  if (cached) return cached;

  const W = 240;
  const H = 48;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  const palettes: Record<
    number,
    { top: string; mid: string; bot: string; floor: string; foam: string; ray: string; kelp: string }
  > = {
    1: { top: '#0c3f66', mid: '#082e4d', bot: '#051d34', floor: '#041425', foam: '#7dd3fc', ray: '#0ea5e9', kelp: '#0d5c75' },
    2: { top: '#09385c', mid: '#062845', bot: '#04182d', floor: '#031020', foam: '#38bdf8', ray: '#0284c7', kelp: '#0f5266' },
    3: { top: '#092c54', mid: '#061e3d', bot: '#041329', floor: '#030c1c', foam: '#60a5fa', ray: '#2563eb', kelp: '#1e3a6e' },
    4: { top: '#11224d', mid: '#0b1738', bot: '#060e26', floor: '#04091a', foam: '#818cf8', ray: '#4f46e5', kelp: '#2e2b6b' },
    5: { top: '#1c1644', mid: '#120e31', bot: '#09071f', floor: '#050414', foam: '#c084fc', ray: '#7c3aed', kelp: '#432070' },
    6: { top: '#261038', mid: '#170926', bot: '#0b0416', floor: '#06020d', foam: '#f472b6', ray: '#be185d', kelp: '#591642' },
  };
  const pal = palettes[clampedDepth] ?? palettes[1];

  // Layered pixel water column bands
  r(ctx, 0, 0, W, 13, pal.top);
  r(ctx, 0, 13, W, 17, pal.mid);
  r(ctx, 0, 30, W, 13, pal.bot);
  r(ctx, 0, 43, W, 5, pal.floor);

  // Diagonal pixel caustic light shafts
  for (let bx = 14; bx < W - 12; bx += 36) {
    for (let y = 3; y < 38; y += 2) {
      r(ctx, bx + Math.floor(y * 0.35), y, 4, 2, pal.ray);
    }
  }

  // Horizontal subtle sonar scanline shimmer
  for (let y = 8; y < 40; y += 8) {
    r(ctx, 0, y, W, 1, pal.mid);
  }

  // Silhouetted seabed kelp fronds & rocks along floor
  const kelpClusters = [16, 52, 92, 138, 178, 218];
  for (const kx of kelpClusters) {
    r(ctx, kx, 36, 2, 8, pal.kelp);
    r(ctx, kx + 1, 33, 2, 4, pal.kelp);
    r(ctx, kx - 2, 40, 2, 4, pal.kelp);
  }

  // Pixel wave crest along top water surface
  for (let x = 0; x < W; x += 6) {
    const waveY = (x / 6) % 2 === 0 ? 1 : 2;
    r(ctx, x, waveY, 4, 1, pal.foam);
    r(ctx, x + 1, waveY + 1, 2, 1, pal.ray);
  }

  // Crisp sonar ruler graduations along bottom rail (10% minor, 25%/50%/75% major)
  for (let pct = 10; pct < 100; pct += 5) {
    const x = Math.round((pct / 100) * W);
    const isQuarter = pct === 25 || pct === 50 || pct === 75;
    const isTen = pct % 10 === 0;
    const tickH = isQuarter ? 7 : isTen ? 4 : 2;
    r(ctx, x, H - tickH, isQuarter ? 2 : 1, tickH, isQuarter ? '#fde047' : pal.foam);
  }

  // Ambient floating bioluminescent micro-bubbles
  const bubbles = [
    [22, 26],
    [58, 16],
    [88, 31],
    [122, 19],
    [158, 28],
    [194, 15],
    [224, 24],
  ];
  for (const [bx, by] of bubbles) {
    r(ctx, bx, by, 2, 2, pal.foam);
    r(ctx, bx, by, 1, 1, '#ffffff');
  }

  const url = c.toDataURL('image/png');
  waterTrackBgCache.set(clampedDepth, url);
  return url;
}

/**
 * Generates a custom 240x24 pixel-art Hydro-Reel Pressure Gauge housing backdrop
 * with 10 recessed calibration chambers and riveted brass quarter-marks.
 */
export function getMinigameProgressTrackBgDataUrl(): string {
  if (typeof document === 'undefined') return '';
  if (progressTrackBgCache) return progressTrackBgCache;

  const W = 240;
  const H = 24;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  // Deep recessed pressure tube interior
  r(ctx, 0, 0, W, H, '#050d1b');
  r(ctx, 0, 2, W, 3, '#0a192e');
  r(ctx, 0, H - 3, W, 3, '#030812');

  // 10 recessed chamber cells separated by vertical calibration ribs
  for (let i = 1; i < 10; i++) {
    const x = Math.round((i / 10) * W);
    const isHalf = i === 5;
    r(ctx, x - 1, 2, 2, H - 4, '#0c223d');
    r(ctx, x, 3, 1, H - 6, isHalf ? '#38bdf8' : '#1b3b63');
  }

  // Brass quarter pins (25% / 75%)
  for (const q of [0.25, 0.75]) {
    const qx = Math.round(q * W);
    r(ctx, qx - 1, 1, 2, 3, '#f59e0b');
    r(ctx, qx - 1, H - 4, 2, 3, '#f59e0b');
  }

  progressTrackBgCache = c.toDataURL('image/png');
  return progressTrackBgCache;
}

/**
 * Generates a 24x24 pixel-art Mechanical Angler's Reel & Brass Tension Gear emblem.
 */
export function getMinigameReelIconDataUrl(): string {
  if (typeof document === 'undefined') return '';
  if (reelIconDataUrlCache) return reelIconDataUrlCache;

  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  // Dark outline & brass gear teeth
  r(ctx, 8, 2, 8, 20, '#090d16');
  r(ctx, 2, 8, 20, 8, '#090d16');
  r(ctx, 4, 4, 16, 16, '#090d16');

  // Outer metallic reel housing
  r(ctx, 9, 3, 6, 18, '#f59e0b');
  r(ctx, 3, 9, 18, 6, '#f59e0b');
  r(ctx, 5, 5, 14, 14, '#fbbf24');
  r(ctx, 6, 6, 12, 12, '#0f2942');

  // Spool cyan braided fishing line core
  r(ctx, 7, 7, 10, 10, '#0284c7');
  r(ctx, 8, 8, 8, 8, '#38bdf8');
  r(ctx, 9, 8, 6, 2, '#bae6fd');

  // Center chrome crank hub & handle arm
  r(ctx, 10, 10, 4, 4, '#e2e8f0');
  r(ctx, 11, 11, 2, 2, '#ffffff');
  r(ctx, 14, 11, 6, 2, '#cbd5e1');
  r(ctx, 18, 9, 3, 4, '#ef4444');
  r(ctx, 19, 9, 1, 2, '#fca5a5');

  reelIconDataUrlCache = c.toDataURL('image/png');
  return reelIconDataUrlCache;
}

/**
 * Generates a 28x28 pixel-art Golden Angler's Guild Trophy Crest for the Successful Catch Window.
 */
export function getMinigameTrophyCrestDataUrl(): string {
  if (typeof document === 'undefined') return '';
  if (trophyCrestDataUrlCache) return trophyCrestDataUrlCache;

  const c = document.createElement('canvas');
  c.width = 28;
  c.height = 28;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  // Shield plaque outline
  r(ctx, 4, 3, 20, 18, '#090d16');
  r(ctx, 6, 21, 16, 3, '#090d16');
  r(ctx, 10, 24, 8, 2, '#090d16');

  // Golden crest rim & sapphire inner field
  r(ctx, 5, 4, 18, 16, '#f59e0b');
  r(ctx, 7, 20, 14, 3, '#d97706');
  r(ctx, 11, 23, 6, 2, '#b45309');
  r(ctx, 6, 5, 16, 2, '#fde047');
  r(ctx, 7, 7, 14, 12, '#0c2d52');
  r(ctx, 9, 19, 10, 2, '#0c2d52');

  // Golden leaping trophy fish & gem star inside crest
  r(ctx, 9, 11, 9, 5, '#fbbf24');
  r(ctx, 11, 10, 6, 2, '#fde047');
  r(ctx, 12, 10, 4, 1, '#ffffff');
  r(ctx, 7, 10, 2, 7, '#f59e0b');
  r(ctx, 16, 12, 1, 1, '#090d16');
  // Top emerald gem crown jewel
  r(ctx, 12, 4, 4, 4, '#10b981');
  r(ctx, 13, 5, 2, 2, '#6ee7b7');

  trophyCrestDataUrlCache = c.toDataURL('image/png');
  return trophyCrestDataUrlCache;
}

const staminaEmblemCache = new Map<string, string>();
const healthHeartEmblemCache = new Map<string, string>();
const lineSpoolEmblemCache = new Map<string, string>();
const depthCrestCache = new Map<number, string>();
let impactCrestCache: string | null = null;
const sonarBulkheadCache = new Map<'left' | 'right', string>();

/**
 * Generates a 32x32 pixel-art Riveted Brass Stamina & Thrashing Tail Medallion.
 * Mode colors the energy lightning & inner rim (lock=emerald/gold, surge=amber/crimson, recover=violet, drift=cyan).
 */
export function getMinigameStaminaEmblemDataUrl(
  mode: 'lock' | 'surge' | 'recover' | 'drift' = 'drift'
): string {
  if (typeof document === 'undefined') return '';
  const cached = staminaEmblemCache.get(mode);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  const theme =
    mode === 'lock'
      ? { rim: '#f59e0b', rimHi: '#fde047', core: '#064e3b', bolt: '#fde047', fin: '#34d399', spark: '#ffffff' }
      : mode === 'surge'
        ? { rim: '#ea580c', rimHi: '#fdba74', core: '#450a0a', bolt: '#fb923c', fin: '#f87171', spark: '#fef08a' }
        : mode === 'recover'
          ? { rim: '#9333ea', rimHi: '#d8b4fe', core: '#2e1065', bolt: '#e879f9', fin: '#c084fc', spark: '#f5d0fe' }
          : { rim: '#0284c7', rimHi: '#7dd3fc', core: '#082f49', bolt: '#38bdf8', fin: '#22d3ee', spark: '#e0f2fe' };

  // Octagonal dark iron outer bezel
  r(ctx, 7, 1, 18, 30, '#050b14');
  r(ctx, 1, 7, 30, 18, '#050b14');
  r(ctx, 4, 4, 24, 24, '#050b14');

  // Sculpted metallic brass/state rim
  r(ctx, 8, 2, 16, 28, theme.rim);
  r(ctx, 2, 8, 28, 16, theme.rim);
  r(ctx, 5, 5, 22, 22, theme.rim);
  r(ctx, 8, 2, 16, 2, theme.rimHi);
  r(ctx, 5, 5, 3, 2, theme.rimHi);

  // Corner brass rivets
  for (const [rx, ry] of [
    [6, 6],
    [24, 6],
    [6, 24],
    [24, 24],
  ]) {
    r(ctx, rx, ry, 2, 2, '#090d16');
    r(ctx, rx, ry, 1, 1, '#ffffff');
  }

  // Deep recessed sonar glass chamber
  r(ctx, 8, 6, 16, 20, theme.core);
  r(ctx, 6, 8, 20, 16, theme.core);
  r(ctx, 9, 7, 14, 2, '#ffffff22');

  // Struggling fish tail crest on left side of chamber
  r(ctx, 7, 11, 3, 4, theme.fin);
  r(ctx, 7, 17, 3, 4, theme.fin);
  r(ctx, 10, 13, 4, 6, theme.fin);
  r(ctx, 8, 12, 2, 1, theme.spark);
  r(ctx, 8, 19, 2, 1, theme.spark);

  // High-voltage winged stamina lightning bolt
  r(ctx, 18, 6, 5, 3, theme.bolt);
  r(ctx, 16, 9, 5, 3, theme.bolt);
  r(ctx, 14, 12, 8, 3, theme.bolt);
  r(ctx, 17, 15, 5, 3, theme.bolt);
  r(ctx, 15, 18, 5, 3, theme.bolt);
  r(ctx, 13, 21, 4, 4, theme.bolt);
  // Crisp white lightning core spine
  r(ctx, 19, 7, 2, 2, theme.spark);
  r(ctx, 17, 10, 2, 2, theme.spark);
  r(ctx, 16, 13, 4, 2, theme.spark);
  r(ctx, 18, 16, 2, 2, theme.spark);
  r(ctx, 15, 19, 2, 2, theme.spark);

  const url = c.toDataURL('image/png');
  staminaEmblemCache.set(mode, url);
  return url;
}

/**
 * Generates a 32x32 pixel-art Faceted Ruby Vitality Heart Medallion for Daze Fish Health.
 */
export function getMinigameHealthHeartEmblemDataUrl(damaged = false): string {
  if (typeof document === 'undefined') return '';
  const key = damaged ? 'damaged' : 'intact';
  const cached = healthHeartEmblemCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  // Octagonal obsidian-gold bezel
  r(ctx, 7, 1, 18, 30, '#050b14');
  r(ctx, 1, 7, 30, 18, '#050b14');
  r(ctx, 4, 4, 24, 24, '#050b14');

  r(ctx, 8, 2, 16, 28, '#d97706');
  r(ctx, 2, 8, 28, 16, '#d97706');
  r(ctx, 5, 5, 22, 22, '#f59e0b');
  r(ctx, 8, 2, 16, 2, '#fde047');

  // Deep crimson chamber
  r(ctx, 8, 6, 16, 20, '#2a0610');
  r(ctx, 6, 8, 20, 16, '#2a0610');

  // Sculpted Ruby Vitality Heart
  // Left & right upper lobes
  r(ctx, 8, 9, 6, 6, '#dc2626');
  r(ctx, 18, 9, 6, 6, '#dc2626');
  r(ctx, 7, 11, 18, 6, '#ef4444');
  r(ctx, 9, 17, 14, 3, '#dc2626');
  r(ctx, 11, 20, 10, 2, '#b91c1c');
  r(ctx, 13, 22, 6, 2, '#991b1b');
  r(ctx, 15, 24, 2, 2, '#7f1d1d');

  // Specular ruby facets
  r(ctx, 9, 10, 3, 2, '#fca5a5');
  r(ctx, 10, 10, 2, 1, '#ffffff');
  r(ctx, 19, 10, 3, 2, '#fca5a5');

  // Golden fracture lightning cracks when reeling damage is being dealt
  if (damaged) {
    r(ctx, 16, 11, 2, 3, '#fde047');
    r(ctx, 14, 14, 3, 2, '#ffffff');
    r(ctx, 15, 16, 2, 4, '#fde047');
    r(ctx, 13, 20, 2, 2, '#fb923c');
  }

  const url = c.toDataURL('image/png');
  healthHeartEmblemCache.set(key, url);
  return url;
}

/**
 * Generates a 32x32 pixel-art Mechanical Braided-Line Spool Medallion for Line Tension.
 * - 'ok': cool cyan-emerald taut filament spool
 * - 'taut': glowing red-hot friction spool with unspooling spark wisps
 * - 'safe': locked golden pawl clamp during Daze
 */
export function getMinigameLineSpoolEmblemDataUrl(
  mode: 'ok' | 'taut' | 'safe' = 'ok'
): string {
  if (typeof document === 'undefined') return '';
  const cached = lineSpoolEmblemCache.get(mode);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  const palette =
    mode === 'taut'
      ? { flange: '#dc2626', flangeHi: '#fca5a5', line: '#fb923c', lineHi: '#fef08a', core: '#450a0a' }
      : mode === 'safe'
        ? { flange: '#0284c7', flangeHi: '#7dd3fc', line: '#38bdf8', lineHi: '#e0f2fe', core: '#082f49' }
        : { flange: '#d97706', flangeHi: '#fde047', line: '#10b981', lineHi: '#6ee7b7', core: '#064e3b' };

  // Dark housing silhouette
  r(ctx, 4, 3, 24, 26, '#050b14');
  r(ctx, 2, 7, 28, 18, '#050b14');

  // Top & bottom metallic spool flanges
  r(ctx, 6, 4, 20, 4, palette.flange);
  r(ctx, 7, 4, 18, 2, palette.flangeHi);
  r(ctx, 6, 24, 20, 4, palette.flange);
  r(ctx, 7, 26, 18, 1, '#090d16');

  // Spool drum body with braided line windings
  r(ctx, 8, 8, 16, 16, palette.core);
  for (let y = 9; y <= 21; y += 3) {
    r(ctx, 9, y, 14, 2, palette.line);
    r(ctx, 11, y, 8, 1, palette.lineHi);
  }

  // Outgoing taut fishing filament leading out to the right
  r(ctx, 23, 13, 8, 2, palette.lineHi);
  r(ctx, 25, 12, 6, 1, '#ffffff');

  if (mode === 'taut') {
    // Friction heat sparks flying off the spool flanges
    r(ctx, 3, 11, 3, 2, '#fde047');
    r(ctx, 2, 18, 3, 2, '#fb923c');
    r(ctx, 27, 8, 3, 2, '#ffffff');
    r(ctx, 27, 20, 3, 2, '#fde047');
  } else if (mode === 'safe') {
    // Locked brass ratchet pawl tooth engaged on left side
    r(ctx, 3, 12, 5, 8, '#f59e0b');
    r(ctx, 4, 13, 3, 2, '#fde047');
  }

  const url = c.toDataURL('image/png');
  lineSpoolEmblemCache.set(mode, url);
  return url;
}

/**
 * Generates a 32x32 pixel-art Bathymetric Depth Jewel & Anchor Crest with 1..6 glowing stratum pips.
 */
export function getMinigameDepthCrestDataUrl(depth = 1): string {
  if (typeof document === 'undefined') return '';
  const clamped = Math.max(1, Math.min(6, Math.round(depth || 1)));
  const cached = depthCrestCache.get(clamped);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  const tierColors = ['#4ade80', '#38bdf8', '#60a5fa', '#a855f7', '#ec4899', '#facc15'];
  const gemColor = tierColors[clamped - 1] ?? '#38bdf8';

  // Shield plaque outline
  r(ctx, 4, 2, 24, 28, '#050b14');
  r(ctx, 2, 6, 28, 20, '#050b14');

  // Brass maritime bezel
  r(ctx, 5, 3, 22, 26, '#1e3a5f');
  r(ctx, 6, 4, 20, 24, '#071526');
  r(ctx, 5, 3, 22, 2, '#38bdf8');

  // Central maritime anchor + bathymetric gem core
  r(ctx, 14, 6, 4, 3, '#fde047');
  r(ctx, 15, 9, 2, 11, '#e2e8f0');
  r(ctx, 11, 11, 10, 2, '#cbd5e1');
  // Curved anchor flukes
  r(ctx, 9, 17, 3, 4, '#94a3b8');
  r(ctx, 20, 17, 3, 4, '#94a3b8');
  r(ctx, 11, 19, 10, 2, '#cbd5e1');

  // Glowing depth jewel at anchor heart
  r(ctx, 13, 12, 6, 6, '#090d16');
  r(ctx, 14, 13, 4, 4, gemColor);
  r(ctx, 14, 13, 2, 2, '#ffffff');

  // 6 pixel depth stratum pips along bottom bar (lit up to `clamped`)
  for (let i = 0; i < 6; i++) {
    const px = 7 + i * 3;
    const isLit = i < clamped;
    r(ctx, px, 23, 2, 3, isLit ? gemColor : '#1e293b');
    if (isLit) {
      r(ctx, px, 23, 2, 1, '#ffffff');
    }
  }

  const url = c.toDataURL('image/png');
  depthCrestCache.set(clamped, url);
  return url;
}

/**
 * Generates a 24x24 pixel-art Rotational Impact Slash Crest for Daze accumulated damage badge.
 */
export function getMinigameImpactCrestDataUrl(): string {
  if (typeof document === 'undefined') return '';
  if (impactCrestCache) return impactCrestCache;

  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  // Starburst impact silhouette
  r(ctx, 3, 3, 18, 18, '#050b14');
  r(ctx, 5, 5, 14, 14, '#991b1b');
  r(ctx, 7, 3, 10, 18, '#dc2626');
  r(ctx, 3, 7, 18, 10, '#dc2626');

  // Golden rotational slash arc & white-hot core
  r(ctx, 6, 6, 12, 12, '#f97316');
  r(ctx, 8, 8, 8, 8, '#fde047');
  r(ctx, 10, 10, 4, 4, '#ffffff');
  r(ctx, 5, 11, 3, 2, '#ffffff');
  r(ctx, 16, 11, 3, 2, '#ffffff');
  r(ctx, 11, 5, 2, 3, '#ffffff');
  r(ctx, 11, 16, 2, 3, '#ffffff');

  impactCrestCache = c.toDataURL('image/png');
  return impactCrestCache;
}

/**
 * Generates a 20x80 pixel-art Riveted Brass & Cryo-Glass Sonar Tank Bulkhead end-cap.
 */
export function getMinigameSonarBulkheadDataUrl(side: 'left' | 'right'): string {
  if (typeof document === 'undefined') return '';
  const cached = sonarBulkheadCache.get(side);
  if (cached) return cached;

  const W = 20;
  const H = 80;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  // Heavy abyssal bronze-steel pillar
  r(ctx, 0, 0, W, H, '#060d18');
  r(ctx, 2, 2, W - 4, H - 4, '#132842');
  r(ctx, 4, 4, W - 8, H - 8, '#1d3b5e');

  // Brass vertical structural flange facing the tank interior
  const flangeX = side === 'left' ? W - 5 : 1;
  r(ctx, flangeX, 2, 4, H - 4, '#b45309');
  r(ctx, flangeX + 1, 3, 2, H - 6, '#f59e0b');
  r(ctx, flangeX + 1, 4, 1, H - 8, '#fde047');

  // Cryo-sonar glowing pressure conduits & brass rivets
  for (const ry of [8, 22, 38, 54, 68]) {
    const rx = side === 'left' ? 5 : 8;
    r(ctx, rx, ry, 6, 4, '#050b14');
    r(ctx, rx + 1, ry + 1, 4, 2, ry === 38 ? '#38bdf8' : '#fbbf24');
    r(ctx, rx + 1, ry + 1, 1, 1, '#ffffff');
  }

  const url = c.toDataURL('image/png');
  sonarBulkheadCache.set(side, url);
  return url;
}


export function getFishingItemTexture32(
  itemId: number,
  def?: ItemDefinition
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!((itemId >= 240 && itemId <= 251) || (itemId >= 260 && itemId <= 286))) {
    return null;
  }
  const cached = fishing32TextureCache.get(itemId);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  const itemDef = def ?? (CATALOG[itemId] as ItemDefinition | undefined);
  const ok =
    itemId >= 240 && itemId <= 251
      ? drawBaitArt32(ctx, itemId, itemDef)
      : drawFishArt32(ctx, itemId);
  if (!ok) return null;

  fishing32TextureCache.set(itemId, c);
  return c;
}

export function drawFishingItem32(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  def: ItemDefinition,
  targetWidth?: number,
  targetHeight?: number
): boolean {
  if (!((itemId >= 240 && itemId <= 251) || (itemId >= 260 && itemId <= 286))) {
    return false;
  }
  const w = targetWidth ?? (ctx.canvas ? ctx.canvas.width : 32);
  const h = targetHeight ?? (ctx.canvas ? ctx.canvas.height : 32);
  const tex = getFishingItemTexture32(itemId, def);
  if (!tex) return false;
  const prevSmoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tex, 0, 0, 32, 32, 0, 0, w, h);
  ctx.imageSmoothingEnabled = prevSmoothing;
  return true;
}

import { ITEM_IDS } from './catalogIds.ts';

/**
 * 30x30 ("30-bit") Pixel-Art Renderer for Modern Processed Structural Blocks (1140..1159)
 * and Modern Architectural Background Walls (1160..1169).
 *
 * Designed for crisp 2x integer scaling onto Alteria's 60px tile texture grid with
 * varied urban, industrial, natural stone, milled timber, ceramic, and glass finishes.
 */

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= 30 || iy < 0 || iy >= 30) return;
  ctx.fillStyle = color;
  ctx.fillRect(ix, iy, 1, 1);
}

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(30, Math.round(x + w));
  const y1 = Math.min(30, Math.round(y + h));
  if (x1 <= x0 || y1 <= y0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function prng(seed: number): () => number {
  let s = (seed * 2654435761 + 1013904223) >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function frameBlock30(
  ctx: CanvasRenderingContext2D,
  base: string,
  hi: string,
  sh: string,
  out: string
): void {
  rect(ctx, 0, 0, 30, 30, out);
  rect(ctx, 1, 1, 28, 28, base);
  rect(ctx, 1, 1, 28, 1, hi);
  rect(ctx, 1, 1, 1, 28, hi);
  rect(ctx, 1, 28, 28, 1, sh);
  rect(ctx, 28, 1, 1, 28, sh);
}

function addMicroSpeckle(
  ctx: CanvasRenderingContext2D,
  seed: number,
  count: number,
  lightColor: string,
  darkColor: string,
  inset = 2
): void {
  const rand = prng(seed);
  const span = 30 - inset * 2;
  for (let i = 0; i < count; i++) {
    const x = inset + Math.floor(rand() * span);
    const y = inset + Math.floor(rand() * span);
    px(ctx, x, y, rand() > 0.5 ? lightColor : darkColor);
  }
}

function drawBrickCourses(
  ctx: CanvasRenderingContext2D,
  out: string,
  mortar: string,
  bricks: readonly [string, string, string],
  hi: string,
  sh: string,
  rowHeight: number,
  seed: number,
  withBorder: boolean
): void {
  const rand = prng(seed);
  rect(ctx, 0, 0, 30, 30, withBorder ? out : mortar);
  const start = withBorder ? 1 : 0;
  const end = withBorder ? 29 : 30;
  rect(ctx, start, start, end - start, end - start, mortar);

  let rowIdx = 0;
  for (let y = start; y < end; y += rowHeight) {
    const bh = Math.min(rowHeight - 1, end - y);
    if (bh <= 0) break;
    const offset = rowIdx % 2 === 0 ? 0 : 7;
    const brickW = 14;
    for (let bx = start - offset; bx < end; bx += brickW) {
      const x0 = Math.max(start, bx);
      const x1 = Math.min(end, bx + brickW - 1);
      const bw = x1 - x0;
      if (bw <= 0) continue;
      const body = bricks[Math.floor(rand() * bricks.length)];
      rect(ctx, x0, y, bw, bh, body);
      rect(ctx, x0, y, bw, 1, hi);
      if (bh >= 3) {
        rect(ctx, x0, y + bh - 1, bw, 1, sh);
      }
      if (bw >= 4 && bh >= 3) {
        px(ctx, x0 + 1 + Math.floor(rand() * (bw - 2)), y + 1 + Math.floor(rand() * (bh - 2)), sh);
      }
    }
    rowIdx += 1;
  }
}

export function drawModernStructuralTile30(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  out: string
): boolean {
  switch (itemId) {
    // =========================================================================
    // 20 MODERN PROCESSED FOREGROUND STRUCTURAL BLOCKS (1140..1159)
    // =========================================================================
    case ITEM_IDS.MODERN_POURED_CONCRETE: {
      // Cast concrete slab with clean bevel, vertical formwork joint, and 4 tie-rod holes
      frameBlock30(ctx, '#94a3b8', '#cbd5e1', '#64748b', out);
      // Subtle horizontal pour bands
      rect(ctx, 2, 14, 26, 1, '#7c8b9e');
      rect(ctx, 2, 15, 26, 1, '#adb9c8');
      // Subtle vertical seam
      rect(ctx, 15, 2, 1, 26, '#7c8b9e');
      rect(ctx, 16, 2, 1, 26, '#aebbc9');
      addMicroSpeckle(ctx, 1140, 48, '#b8c4d4', '#748294', 2);
      // 4 circular formwork tie-rod recesses
      for (const [tx, ty] of [
        [6, 6],
        [22, 6],
        [6, 22],
        [22, 22],
      ]) {
        rect(ctx, tx, ty, 3, 3, '#475569');
        px(ctx, tx + 1, ty + 1, '#334155');
        px(ctx, tx + 2, ty + 2, '#cbd5e1');
      }
      return true;
    }

    case ITEM_IDS.MODERN_RED_BRICK: {
      // Urban kiln-fired running-bond clay bricks with clean cement mortar
      drawBrickCourses(
        ctx,
        out,
        '#d6d3d1',
        ['#b44b3c', '#a33f32', '#c25746'],
        '#d97666',
        '#7c2d23',
        7,
        1141,
        true
      );
      return true;
    }

    case ITEM_IDS.MODERN_CINDER_BLOCK: {
      // Coarse-aggregate industrial cinder blocks (2 courses of wide CMU masonry)
      frameBlock30(ctx, '#78716c', '#a8a29e', '#44403c', out);
      // Mortar channels
      rect(ctx, 1, 14, 28, 2, '#57534e');
      rect(ctx, 14, 1, 2, 13, '#57534e');
      rect(ctx, 7, 16, 2, 13, '#57534e');
      rect(ctx, 22, 16, 2, 13, '#57534e');
      // Block bevel highlights inside courses
      rect(ctx, 2, 2, 12, 1, '#a8a29e');
      rect(ctx, 16, 2, 12, 1, '#a8a29e');
      rect(ctx, 2, 16, 5, 1, '#a8a29e');
      rect(ctx, 9, 16, 13, 1, '#a8a29e');
      rect(ctx, 24, 16, 4, 1, '#a8a29e');
      // Coarse porous aggregate speckle
      addMicroSpeckle(ctx, 1142, 72, '#968f8a', '#4d4844', 2);
      return true;
    }

    case ITEM_IDS.MODERN_TRAVERTINE: {
      // Warm sand-ivory limestone cut with sedimentary mineral strata
      frameBlock30(ctx, '#dfd2b8', '#f5efe2', '#b5a282', out);
      const bands: Array<[number, number, string]> = [
        [4, 2, '#d1c1a3'],
        [8, 1, '#eee5d3'],
        [11, 2, '#c5b291'],
        [16, 1, '#f1eadb'],
        [19, 2, '#ccb998'],
        [24, 2, '#b9a585'],
      ];
      for (const [y, h, c] of bands) {
        rect(ctx, 2, y, 26, h, c);
      }
      // Natural porous travertine horizontal pits
      const rand = prng(1143);
      for (let i = 0; i < 18; i++) {
        const px0 = 2 + Math.floor(rand() * 23);
        const py0 = 3 + Math.floor(rand() * 24);
        rect(ctx, px0, py0, 2 + Math.floor(rand() * 3), 1, '#a6906f');
      }
      // Precision architectural ashlar joint
      rect(ctx, 2, 15, 26, 1, '#9e8a6b');
      return true;
    }

    case ITEM_IDS.MODERN_CARRARA_MARBLE: {
      // Bright polished white marble slab with diagonal cool-grey mineral veins
      frameBlock30(ctx, '#f1f5f9', '#ffffff', '#cbd5e1', out);
      // Soft diagonal mineral veins
      const veins: Array<[number, number, number, string]> = [
        [2, 7, 1, '#cbd5e1'],
        [3, 8, 1, '#94a3b8'],
        [5, 9, 2, '#cbd5e1'],
        [8, 11, 2, '#94a3b8'],
        [11, 13, 3, '#cbd5e1'],
        [15, 16, 2, '#94a3b8'],
        [18, 18, 2, '#cbd5e1'],
        [21, 21, 3, '#94a3b8'],
        [24, 24, 3, '#cbd5e1'],
        // Secondary fine branching vein
        [12, 4, 2, '#cbd5e1'],
        [15, 6, 3, '#94a3b8'],
        [19, 8, 2, '#cbd5e1'],
        [22, 10, 3, '#94a3b8'],
        [4, 20, 3, '#cbd5e1'],
        [8, 22, 3, '#94a3b8'],
        [12, 24, 2, '#cbd5e1'],
      ];
      for (const [vx, vy, vw, col] of veins) {
        rect(ctx, vx, vy, vw, 1, col);
        px(ctx, vx + 1, vy + 1, '#dbe4ee');
      }
      // Glossy specular corner sheen
      rect(ctx, 3, 3, 6, 1, '#ffffff');
      rect(ctx, 3, 4, 3, 1, '#ffffff');
      return true;
    }

    case ITEM_IDS.MODERN_HONED_BASALT: {
      // Matte dark charcoal volcanic ashlar dressed in precision monolithic coursing
      frameBlock30(ctx, '#3f3f46', '#63636e', '#27272a', out);
      rect(ctx, 2, 10, 26, 1, '#27272a');
      rect(ctx, 2, 11, 26, 1, '#52525b');
      rect(ctx, 2, 20, 26, 1, '#27272a');
      rect(ctx, 2, 21, 26, 1, '#52525b');
      rect(ctx, 18, 2, 1, 8, '#27272a');
      rect(ctx, 10, 11, 1, 9, '#27272a');
      rect(ctx, 21, 21, 1, 7, '#27272a');
      addMicroSpeckle(ctx, 1145, 55, '#52525b', '#2c2c31', 2);
      return true;
    }

    case ITEM_IDS.MODERN_OAK_PLANK: {
      // Tongue-and-groove warm honey oak floorboards
      frameBlock30(ctx, '#c69358', '#e2ba84', '#8c5d2f', out);
      for (const y of [8, 15, 22]) {
        rect(ctx, 1, y, 28, 1, '#784c24');
        rect(ctx, 1, y + 1, 28, 1, '#dfb57d');
      }
      // Staggered plank end joints
      rect(ctx, 18, 2, 1, 6, '#784c24');
      rect(ctx, 9, 9, 1, 6, '#784c24');
      rect(ctx, 22, 16, 1, 6, '#784c24');
      rect(ctx, 13, 23, 1, 5, '#784c24');
      // Fine horizontal oak woodgrain streaks
      const rand = prng(1146);
      for (let i = 0; i < 24; i++) {
        const gx = 2 + Math.floor(rand() * 21);
        const gy = 2 + Math.floor(rand() * 25);
        if (gy === 8 || gy === 15 || gy === 22) continue;
        rect(ctx, gx, gy, 3 + Math.floor(rand() * 5), 1, rand() > 0.5 ? '#b37e45' : '#d6a468');
      }
      return true;
    }

    case ITEM_IDS.MODERN_WALNUT_TIMBER: {
      // Rich dark espresso walnut architectural beams
      frameBlock30(ctx, '#5c3c28', '#875c40', '#3b2316', out);
      for (const y of [10, 20]) {
        rect(ctx, 1, y, 28, 1, '#2b180e');
        rect(ctx, 1, y + 1, 28, 1, '#764e36');
      }
      rect(ctx, 12, 2, 1, 8, '#2b180e');
      rect(ctx, 21, 11, 1, 9, '#2b180e');
      rect(ctx, 8, 21, 1, 7, '#2b180e');
      const rand = prng(1147);
      for (let i = 0; i < 26; i++) {
        const gx = 2 + Math.floor(rand() * 20);
        const gy = 2 + Math.floor(rand() * 25);
        if (gy === 10 || gy === 20) continue;
        rect(ctx, gx, gy, 3 + Math.floor(rand() * 6), 1, rand() > 0.5 ? '#4a2e1d' : '#704a32');
      }
      return true;
    }

    case ITEM_IDS.MODERN_WHITEWASH_PINE: {
      // Pale coastal whitewashed pine boards with soft bleached woodgrain
      frameBlock30(ctx, '#e2dfd5', '#f7f5ef', '#b7b1a4', out);
      for (const y of [8, 15, 22]) {
        rect(ctx, 1, y, 28, 1, '#a9a294');
        rect(ctx, 1, y + 1, 28, 1, '#f3f1ea');
      }
      rect(ctx, 15, 2, 1, 6, '#a9a294');
      rect(ctx, 6, 9, 1, 6, '#a9a294');
      rect(ctx, 21, 16, 1, 6, '#a9a294');
      rect(ctx, 11, 23, 1, 5, '#a9a294');
      const rand = prng(1148);
      for (let i = 0; i < 22; i++) {
        const gx = 2 + Math.floor(rand() * 20);
        const gy = 2 + Math.floor(rand() * 25);
        if (gy === 8 || gy === 15 || gy === 22) continue;
        rect(ctx, gx, gy, 3 + Math.floor(rand() * 5), 1, rand() > 0.45 ? '#d0cbc0' : '#f2efe7');
      }
      return true;
    }

    case ITEM_IDS.MODERN_TERRACOTTA_TILE: {
      // 2x2 warm sun-baked glazed terracotta square pavers
      rect(ctx, 0, 0, 30, 30, out);
      rect(ctx, 1, 1, 28, 28, '#5c3422');
      const tiles: Array<[number, number, string]> = [
        [2, 2, '#c8683c'],
        [16, 2, '#bf5f34'],
        [2, 16, '#bf5f34'],
        [16, 16, '#cf6f43'],
      ];
      for (const [tx, ty, body] of tiles) {
        rect(ctx, tx, ty, 12, 12, body);
        rect(ctx, tx, ty, 12, 1, '#e6976c');
        rect(ctx, tx, ty, 1, 12, '#e6976c');
        rect(ctx, tx, ty + 11, 12, 1, '#8f4122');
        rect(ctx, tx + 11, ty, 1, 12, '#8f4122');
        // Subtle kiln glaze specular highlight
        rect(ctx, tx + 2, ty + 2, 4, 1, '#f0b18c');
        px(ctx, tx + 2, ty + 3, '#f0b18c');
      }
      return true;
    }

    case ITEM_IDS.MODERN_STEEL_GIRDER: {
      // Standalone bolted structural I-beam / steel girder block
      rect(ctx, 0, 0, 30, 30, out);
      // Recessed dark steel interior bay
      rect(ctx, 1, 1, 28, 28, '#334155');
      // Diagonal truss webbing inside bay
      for (let i = 0; i < 18; i++) {
        rect(ctx, 5 + i, 6 + i, 2, 1, '#475569');
        rect(ctx, 23 - i, 6 + i, 2, 1, '#475569');
      }
      // Heavy top & bottom flanges
      rect(ctx, 1, 1, 28, 5, '#64748b');
      rect(ctx, 1, 1, 28, 1, '#cbd5e1');
      rect(ctx, 1, 5, 28, 1, '#1e293b');
      rect(ctx, 1, 24, 28, 5, '#64748b');
      rect(ctx, 1, 24, 28, 1, '#94a3b8');
      rect(ctx, 1, 28, 28, 1, '#1e293b');
      // Heavy left & right vertical gussets
      rect(ctx, 1, 6, 4, 18, '#64748b');
      rect(ctx, 1, 6, 1, 18, '#cbd5e1');
      rect(ctx, 4, 6, 1, 18, '#1e293b');
      rect(ctx, 25, 6, 4, 18, '#64748b');
      rect(ctx, 25, 6, 1, 18, '#94a3b8');
      rect(ctx, 28, 6, 1, 18, '#1e293b');
      // Rivet bolts along flanges
      for (const rx of [3, 9, 15, 21, 26]) {
        px(ctx, rx, 3, '#e2e8f0');
        px(ctx, rx + 1, 3, '#1e293b');
        px(ctx, rx, 26, '#e2e8f0');
        px(ctx, rx + 1, 26, '#1e293b');
      }
      return true;
    }

    case ITEM_IDS.MODERN_CORRUGATED_ZINC: {
      // Galvanized vertical wave-ribbed sheet metal
      rect(ctx, 0, 0, 30, 30, out);
      for (let x = 1; x < 29; x++) {
        const phase = (x - 1) % 4;
        const col =
          phase === 0 ? '#cbd5e1' : phase === 1 ? '#94a3b8' : phase === 2 ? '#64748b' : '#475569';
        rect(ctx, x, 1, 1, 28, col);
      }
      // Subtle top rim sheen + bottom shadow
      rect(ctx, 1, 1, 28, 1, '#e2e8f0');
      rect(ctx, 1, 28, 28, 1, '#334155');
      // Fastener screw rows
      for (const ry of [5, 24]) {
        for (const rx of [5, 13, 21]) {
          px(ctx, rx, ry, '#f8fafc');
          px(ctx, rx + 1, ry, '#1e293b');
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_CORTEN_PLATE: {
      // Standalone weathered oxidized rust-patina architectural steel plate with corner bolts
      frameBlock30(ctx, '#9a4927', '#c96b3d', '#5c2814', out);
      // Inner recessed weld frame
      rect(ctx, 3, 3, 24, 1, '#7c361a');
      rect(ctx, 3, 26, 24, 1, '#b4582e');
      rect(ctx, 3, 3, 1, 24, '#7c361a');
      rect(ctx, 26, 3, 1, 24, '#b4582e');
      // Organic oxidized rust streaks
      const rand = prng(1152);
      for (let i = 0; i < 42; i++) {
        const sx = 4 + Math.floor(rand() * 22);
        const sy = 4 + Math.floor(rand() * 20);
        rect(ctx, sx, sy, 1, 2 + Math.floor(rand() * 3), rand() > 0.5 ? '#7c3419' : '#c46233');
      }
      // Corner hex bolts
      for (const [bx, by] of [
        [5, 5],
        [23, 5],
        [5, 23],
        [23, 23],
      ]) {
        rect(ctx, bx, by, 2, 2, '#3b180b');
        px(ctx, bx, by, '#eab08a');
      }
      return true;
    }

    case ITEM_IDS.MODERN_COPPER_CLADDING: {
      // Brushed standing-seam copper panels with subtle verdigris patina accents
      frameBlock30(ctx, '#c87346', '#ebb08a', '#7e3f22', out);
      // Vertical standing seams
      for (const sx of [10, 20]) {
        rect(ctx, sx, 1, 1, 28, '#6b3218');
        rect(ctx, sx + 1, 1, 1, 28, '#e6a073');
      }
      // Horizontal brushed metallic sheen
      rect(ctx, 2, 6, 8, 1, '#dfa076');
      rect(ctx, 12, 13, 8, 1, '#dfa076');
      rect(ctx, 22, 19, 6, 1, '#dfa076');
      // Subtle verdigris patina along seam edges
      px(ctx, 9, 4, '#5eead4');
      px(ctx, 9, 5, '#2dd4bf');
      px(ctx, 19, 17, '#5eead4');
      px(ctx, 19, 18, '#2dd4bf');
      px(ctx, 9, 24, '#2dd4bf');
      px(ctx, 21, 26, '#5eead4');
      return true;
    }

    case ITEM_IDS.MODERN_REBAR_CONCRETE: {
      // Standalone reinforced bunker-grade concrete module with dark steel edge caps
      rect(ctx, 0, 0, 30, 30, out);
      rect(ctx, 1, 1, 28, 28, '#717882');
      // Chamfered dark steel edge bands on all 4 corners/edges
      rect(ctx, 1, 1, 28, 3, '#3b424d');
      rect(ctx, 1, 26, 28, 3, '#3b424d');
      rect(ctx, 1, 1, 3, 28, '#3b424d');
      rect(ctx, 26, 1, 3, 28, '#3b424d');
      // Steel edge bevels
      rect(ctx, 1, 1, 28, 1, '#9ca3af');
      rect(ctx, 1, 1, 1, 28, '#9ca3af');
      rect(ctx, 1, 28, 28, 1, '#1f242b');
      rect(ctx, 28, 1, 1, 28, '#1f242b');
      // Concrete inner chamfer
      rect(ctx, 4, 4, 22, 1, '#9ca3af');
      rect(ctx, 4, 4, 1, 22, '#9ca3af');
      rect(ctx, 4, 25, 22, 1, '#4b5563');
      rect(ctx, 25, 4, 1, 22, '#4b5563');
      // Exposed recessed rebar window slot in center
      rect(ctx, 10, 11, 10, 8, '#2b3038');
      rect(ctx, 11, 13, 8, 1, '#9ca3af');
      rect(ctx, 11, 16, 8, 1, '#9ca3af');
      rect(ctx, 13, 12, 1, 6, '#6b7280');
      rect(ctx, 16, 12, 1, 6, '#6b7280');
      addMicroSpeckle(ctx, 1154, 30, '#8d96a2', '#565d67', 5);
      return true;
    }

    case ITEM_IDS.MODERN_ASPHALT_PAVING: {
      // Compacted dark bitumen tarmac speckled with fine granite aggregate
      frameBlock30(ctx, '#374151', '#4b5563', '#1f2937', out);
      addMicroSpeckle(ctx, 1155, 110, '#6b7280', '#1f2937', 2);
      // A few bright quartz-granite flecks
      const rand = prng(11559);
      for (let i = 0; i < 16; i++) {
        px(ctx, 2 + Math.floor(rand() * 26), 2 + Math.floor(rand() * 26), '#9ca3af');
      }
      return true;
    }

    case ITEM_IDS.MODERN_SUBWAY_CERAMIC: {
      // Glossy white beveled subway ceramic tiles set in clean slate grout
      drawBrickCourses(
        ctx,
        out,
        '#94a3b8',
        ['#f8fafc', '#f1f5f9', '#e2e8f0'],
        '#ffffff',
        '#cbd5e1',
        7,
        1156,
        true
      );
      return true;
    }

    case ITEM_IDS.MODERN_TERRAZZO_SLAB: {
      // Polished pale cream composite inlaid with colourful multi-mineral chips
      frameBlock30(ctx, '#e5e0d5', '#f5f2eb', '#b8b0a1', out);
      const chips: Array<[number, number, number, number, string]> = [
        [4, 4, 3, 2, '#c8683c'],
        [10, 5, 2, 2, '#475569'],
        [17, 4, 3, 2, '#d97706'],
        [23, 6, 2, 3, '#64748b'],
        [5, 11, 2, 2, '#334155'],
        [12, 10, 3, 2, '#b45309'],
        [20, 12, 2, 2, '#0f766e'],
        [25, 14, 2, 2, '#c8683c'],
        [4, 18, 3, 2, '#64748b'],
        [11, 17, 2, 3, '#c8683c'],
        [17, 19, 3, 2, '#334155'],
        [23, 21, 3, 2, '#d97706'],
        [6, 24, 2, 2, '#0f766e'],
        [14, 24, 3, 2, '#475569'],
        [21, 25, 2, 2, '#b45309'],
      ];
      for (const [cx, cy, cw, ch, col] of chips) {
        rect(ctx, cx, cy, cw, ch, col);
      }
      addMicroSpeckle(ctx, 1157, 24, '#f8f6f0', '#cfc8ba', 2);
      return true;
    }

    case ITEM_IDS.MODERN_CURTAIN_GLASS: {
      // Seamless blue-emerald architectural glass with slender anodized mullions
      rect(ctx, 0, 0, 30, 30, '#1e3a5f');
      // Clear tinted interior glass (semi-transparent so background shines through)
      ctx.clearRect(2, 2, 26, 26);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.fillRect(2, 2, 26, 26);
      // Inner anodized mullion accent
      rect(ctx, 1, 1, 28, 1, '#64748b');
      rect(ctx, 1, 1, 1, 28, '#64748b');
      rect(ctx, 1, 28, 28, 1, '#0f172a');
      rect(ctx, 28, 1, 1, 28, '#0f172a');
      // Diagonal architectural glass reflection streaks
      ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
      for (let i = 0; i < 10; i++) {
        ctx.fillRect(4 + i, 13 - i, 2, 1);
      }
      ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
      for (let i = 0; i < 9; i++) {
        ctx.fillRect(15 + i, 24 - i, 2, 1);
      }
      return true;
    }

    case ITEM_IDS.MODERN_HAZARD_CURB: {
      // Standalone loading-dock precast hazard bumper with amber & charcoal chevrons
      rect(ctx, 0, 0, 30, 30, out);
      // Top concrete deck cap
      rect(ctx, 1, 1, 28, 6, '#94a3b8');
      rect(ctx, 1, 1, 28, 1, '#cbd5e1');
      rect(ctx, 1, 6, 28, 1, '#475569');
      // Bottom concrete foot
      rect(ctx, 1, 23, 28, 6, '#64748b');
      rect(ctx, 1, 23, 28, 1, '#94a3b8');
      rect(ctx, 1, 28, 28, 1, '#334155');
      // Center diagonal hazard band (y: 7..22)
      for (let y = 7; y < 23; y++) {
        for (let x = 1; x < 29; x++) {
          const stripe = ((x + y) >> 2) % 2 === 0;
          px(ctx, x, y, stripe ? '#eab308' : '#1e293b');
        }
      }
      // Subtle specular strip across amber chevrons
      for (let x = 1; x < 29; x++) {
        if (((x + 8) >> 2) % 2 === 0) px(ctx, x, 8, '#fef08a');
      }
      return true;
    }

    // =========================================================================
    // 10 MODERN ARCHITECTURAL BACKGROUND WALLS (1160..1169)
    // =========================================================================
    case ITEM_IDS.MODERN_PLASTER_WALL: {
      // Warm alabaster hand-troweled minimalist plaster backdrop
      rect(ctx, 0, 0, 30, 30, '#ded8cc');
      // Subtle architectural baseboard / trowel texture lines
      rect(ctx, 0, 0, 30, 1, '#eae5db');
      rect(ctx, 0, 29, 30, 1, '#c5beb0');
      addMicroSpeckle(ctx, 1160, 46, '#ede8df', '#cdc6b8', 1);
      return true;
    }

    case ITEM_IDS.MODERN_LOFT_BRICK_WALL: {
      // Muted weathered terracotta loft brickwork (edge-to-edge tiling)
      drawBrickCourses(
        ctx,
        out,
        '#c4b8ae',
        ['#9e5344', '#8f493b', '#aa5d4d'],
        '#b86d5d',
        '#6b342a',
        6,
        1161,
        false
      );
      return true;
    }

    case ITEM_IDS.MODERN_CONCRETE_WALL: {
      // Board-formed architectural concrete panel wall
      rect(ctx, 0, 0, 30, 30, '#7c8694');
      for (const y of [0, 10, 20]) {
        rect(ctx, 0, y, 30, 1, '#586270');
        rect(ctx, 0, y + 1, 30, 1, '#929ca9');
      }
      rect(ctx, 14, 0, 1, 30, '#586270');
      // Subtle tie holes
      for (const [tx, ty] of [
        [6, 5],
        [22, 5],
        [6, 15],
        [22, 15],
        [6, 25],
        [22, 25],
      ]) {
        rect(ctx, tx, ty, 2, 2, '#47505c');
      }
      addMicroSpeckle(ctx, 1162, 36, '#939daa', '#636d7b', 1);
      return true;
    }

    case ITEM_IDS.MODERN_CEDAR_SLAT_WALL: {
      // Vertical warm acoustic cedar slats over dark charcoal felt
      rect(ctx, 0, 0, 30, 30, '#1f2329');
      for (let x = 1; x < 30; x += 5) {
        rect(ctx, x, 0, 3, 30, '#b57b4a');
        rect(ctx, x, 0, 1, 30, '#d49d6c');
        rect(ctx, x + 2, 0, 1, 30, '#85552e');
      }
      // Subtle vertical wood grain notches
      const rand = prng(1163);
      for (let i = 0; i < 18; i++) {
        const slat = Math.floor(rand() * 6);
        const y = Math.floor(rand() * 27);
        rect(ctx, 1 + slat * 5 + 1, y, 1, 3, '#9a6539');
      }
      return true;
    }

    case ITEM_IDS.MODERN_SLATE_TILE_WALL: {
      // Stacked cleft blue-charcoal slate stone wall
      rect(ctx, 0, 0, 30, 30, '#273140');
      const courses: Array<[number, number, number, string]> = [
        [0, 0, 14, '#475569'],
        [15, 0, 15, '#3b485b'],
        [0, 6, 9, '#3e4c60'],
        [10, 6, 13, '#4f5e73'],
        [24, 6, 6, '#435165'],
        [0, 12, 18, '#465468'],
        [19, 12, 11, '#394658'],
        [0, 18, 11, '#4d5c70'],
        [12, 18, 12, '#3d4b5e'],
        [25, 18, 5, '#475569'],
        [0, 24, 16, '#3c495c'],
        [17, 24, 13, '#4b5a6e'],
      ];
      for (const [cx, cy, cw, col] of courses) {
        rect(ctx, cx, cy, cw, 5, col);
        rect(ctx, cx, cy, cw, 1, '#64748b');
        rect(ctx, cx, cy + 4, cw, 1, '#1e2733');
      }
      return true;
    }

    case ITEM_IDS.MODERN_RIBBED_METAL_WALL: {
      // Fluted anodized steel sheet-metal siding wall
      for (let x = 0; x < 30; x++) {
        const p = x % 5;
        const col =
          p === 0 ? '#9ca3af' : p === 1 ? '#6b7280' : p === 2 ? '#525864' : p === 3 ? '#3f4550' : '#7a828f';
        rect(ctx, x, 0, 1, 30, col);
      }
      // Subtle horizontal seam
      rect(ctx, 0, 15, 30, 1, '#373d47');
      return true;
    }

    case ITEM_IDS.MODERN_FROSTED_GLASS_WALL: {
      // Translucent etched studio partition glass with graphite aluminum grid
      rect(ctx, 0, 0, 30, 30, '#475569');
      // Four frosted panes
      const panes: Array<[number, number]> = [
        [1, 1],
        [16, 1],
        [1, 16],
        [16, 16],
      ];
      for (const [px0, py0] of panes) {
        rect(ctx, px0, py0, 13, 13, '#bae6fd');
        rect(ctx, px0, py0, 13, 2, '#e0f2fe');
        rect(ctx, px0, py0 + 11, 13, 2, '#93c5fd');
        // Soft frosted diagonal sheen
        for (let i = 0; i < 6; i++) {
          rect(ctx, px0 + 2 + i, py0 + 8 - i, 2, 1, '#f0f9ff');
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_PARQUET_WALL: {
      // Warm inlaid chevron herringbone hardwood paneling
      rect(ctx, 0, 0, 30, 30, '#784c27');
      for (let y = 0; y < 30; y++) {
        for (let x = 0; x < 30; x++) {
          const colGroup = Math.floor(x / 6);
          const localX = x % 6;
          const dir = colGroup % 2 === 0 ? localX : 5 - localX;
          const stripe = (y + dir) % 6;
          if (stripe === 0 || localX === 0) {
            px(ctx, x, y, '#6b4220');
          } else if (stripe === 1) {
            px(ctx, x, y, colGroup % 2 === 0 ? '#d4a370' : '#c6925e');
          } else {
            px(ctx, x, y, colGroup % 2 === 0 ? '#b6804d' : '#a47040');
          }
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_SAGE_TILE_WALL: {
      // Soft celadon-sage ceramic square mosaic tiles with crisp pale grout
      rect(ctx, 0, 0, 30, 30, '#dce5e2');
      const shades = ['#84a59d', '#7a9c94', '#8eb0a8', '#75968e'];
      const rand = prng(1168);
      for (let ty = 0; ty < 30; ty += 6) {
        for (let tx = 0; tx < 30; tx += 6) {
          const base = shades[Math.floor(rand() * shades.length)];
          rect(ctx, tx, ty, 5, 5, base);
          rect(ctx, tx, ty, 5, 1, '#a9c4bd');
          rect(ctx, tx, ty + 4, 5, 1, '#5d7c74');
          px(ctx, tx + 1, ty + 1, '#cbd9d5');
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_CONDUIT_WALL: {
      // Dark industrial workshop wall with brushed copper and steel service pipes
      rect(ctx, 0, 0, 30, 30, '#1e293b');
      // Subtle steel panel backing
      rect(ctx, 1, 1, 28, 28, '#283548');
      rect(ctx, 15, 0, 1, 30, '#172030');
      rect(ctx, 0, 15, 30, 1, '#172030');
      // Horizontal brushed steel conduit pipe (top)
      rect(ctx, 0, 5, 30, 4, '#64748b');
      rect(ctx, 0, 5, 30, 1, '#cbd5e1');
      rect(ctx, 0, 8, 30, 1, '#334155');
      // Horizontal copper utility pipe (lower)
      rect(ctx, 0, 20, 30, 4, '#c86d3b');
      rect(ctx, 0, 20, 30, 1, '#f0b18c');
      rect(ctx, 0, 23, 30, 1, '#7c3818');
      // Vertical steel junction conduit
      rect(ctx, 21, 0, 4, 30, '#475569');
      rect(ctx, 21, 0, 1, 30, '#94a3b8');
      rect(ctx, 24, 0, 1, 30, '#1e293b');
      // Pipe mounting brackets & junction bolts
      for (const bx of [7, 15]) {
        rect(ctx, bx, 4, 2, 6, '#334155');
        px(ctx, bx, 4, '#94a3b8');
        rect(ctx, bx, 19, 2, 6, '#334155');
        px(ctx, bx, 19, '#94a3b8');
      }
      rect(ctx, 20, 12, 6, 5, '#334155');
      rect(ctx, 21, 13, 4, 3, '#64748b');
      px(ctx, 22, 14, '#f59e0b');
      return true;
    }

    default:
      return false;
  }
}

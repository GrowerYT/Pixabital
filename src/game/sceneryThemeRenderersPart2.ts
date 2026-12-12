/**
 * Modular Art-Directed Scenery Backdrop Renderers (Part 2: Concepts #14, #15, #17, #20)
 * --------------------------------------------------------------------------------------
 * High-Bit Pixel-Art Resolution (1 logical texel = `px`, matching the 30x30 -> 60x60 world grid).
 * Implements Cherry Blossom (#14), Industrial Skyline (#15), Radiation Zone (#17),
 * and Red Giant — Dyson Sphere (#20).
 */

import {
  computeSignatureEventEnvelope,
  type SceneryBackdropHelpers,
} from './sceneryThemeRenderers.ts';

/**
 * Draws an ornamental flowering Cherry Blossom tree with dark gnarled branching silhouettes
 * and 4-shade layered Sakura blossom clusters.
 */
function drawOrnamentalCherryTree(
  sCtx: CanvasRenderingContext2D,
  helpers: SceneryBackdropHelpers,
  trunkX: number,
  baseY: number,
  scale = 1
) {
  const th = Math.round(15 * scale);
  // Dark gnarly trunk & bark highlight
  sCtx.fillStyle = '#1f0d12';
  sCtx.fillRect(trunkX - 2, baseY - th, 4, th);
  sCtx.fillRect(trunkX - 3, baseY - 3, 6, 3);
  sCtx.fillStyle = '#3d1a24';
  sCtx.fillRect(trunkX - 2, baseY - th, 1, th);

  // Recognisable dark spreading branches extending into the crown
  helpers.drawPixelLine(
    sCtx,
    trunkX,
    baseY - Math.round(th * 0.58),
    trunkX - Math.round(12 * scale),
    baseY - th - 3,
    '#1f0d12',
    2
  );
  helpers.drawPixelLine(
    sCtx,
    trunkX,
    baseY - Math.round(th * 0.68),
    trunkX + Math.round(12 * scale),
    baseY - th - 4,
    '#1f0d12',
    2
  );
  helpers.drawPixelLine(
    sCtx,
    trunkX - Math.round(5 * scale),
    baseY - Math.round(th * 0.85),
    trunkX - Math.round(15 * scale),
    baseY - th + 1,
    '#1f0d12',
    1
  );
  helpers.drawPixelLine(
    sCtx,
    trunkX + Math.round(5 * scale),
    baseY - Math.round(th * 0.88),
    trunkX + Math.round(15 * scale),
    baseY - th,
    '#1f0d12',
    1
  );

  const clusters = [
    { dx: 0, dy: -th - Math.round(7 * scale), r: Math.round(10 * scale) },
    { dx: -Math.round(11 * scale), dy: -th - Math.round(3 * scale), r: Math.round(8 * scale) },
    { dx: Math.round(11 * scale), dy: -th - Math.round(4 * scale), r: Math.round(8 * scale) },
    { dx: -Math.round(6 * scale), dy: -th - Math.round(11 * scale), r: Math.round(7 * scale) },
    { dx: Math.round(6 * scale), dy: -th - Math.round(10 * scale), r: Math.round(7 * scale) },
  ];

  for (const c of clusters) {
    helpers.drawPixelDisc(sCtx, trunkX + c.dx, baseY + c.dy + 2, c.r, '#be185d', true);
  }
  for (const c of clusters) {
    helpers.drawPixelDisc(sCtx, trunkX + c.dx, baseY + c.dy, c.r, '#ec4899', true);
  }
  for (const c of clusters) {
    helpers.drawPixelDisc(
      sCtx,
      trunkX + c.dx - 1,
      baseY + c.dy - 1,
      Math.max(2, Math.round(c.r * 0.72)),
      '#f9a8d4',
      true
    );
  }
  for (const c of clusters) {
    helpers.drawPixelDisc(
      sCtx,
      trunkX + c.dx - 1,
      baseY + c.dy - 2,
      Math.max(1, Math.round(c.r * 0.42)),
      '#ffffff'
    );
  }

  // Re-stamp dark branch forks peeking through the lower blossom canopy
  helpers.drawPixelLine(
    sCtx,
    trunkX,
    baseY - Math.round(th * 0.65),
    trunkX - Math.round(7 * scale),
    baseY - th - 1,
    '#1f0d12',
    1
  );
  helpers.drawPixelLine(
    sCtx,
    trunkX,
    baseY - Math.round(th * 0.72),
    trunkX + Math.round(7 * scale),
    baseY - th - 2,
    '#1f0d12',
    1
  );
}

// ============================================================================
// #14 CHERRY BLOSSOM (HIGH-BIT ORNAMENTAL SAKURA GROVES & CANOPY CASCADE)
// ============================================================================
export function drawCherryBlossomBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX: number,
  camY: number,
  overridePx: number | undefined,
  helpers: SceneryBackdropHelpers
) {
  const t = nowMs * 0.001;
  const px = helpers.resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const isPreview = Math.min(w, h) <= 180;

  // 1. 9-Band Dithered Ornamental Spring Sky & Soft Sun Disc
  const skyLayer = helpers.getOrBuildStaticLayer('cherry_blossom_sky', 'v2', pw, ph, (pCtx, cw, ch) => {
    helpers.drawDitheredSkyBands(
      pCtx,
      cw,
      ch,
      [
        '#1e112a',
        '#2d183d',
        '#412354',
        '#59316e',
        '#75428a',
        '#9658a3',
        '#b874bd',
        '#d998d4',
        '#f5cce8',
      ],
      10
    );
    const sunX = Math.round(cw * 0.26);
    const sunY = Math.round(ch * 0.24);
    const sunR = Math.max(9, Math.round(Math.min(cw, ch) * 0.085));
    helpers.drawPixelDisc(pCtx, sunX, sunY, sunR + 6, '#e879f9', true);
    helpers.drawPixelDisc(pCtx, sunX, sunY, sunR + 2, '#fce7f3', true);
    helpers.drawPixelDisc(pCtx, sunX, sunY, sunR, '#ffffff');
  });

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (skyLayer) {
    ctx.drawImage(skyLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const parFarX = camX * 0.045;
  const parMidX = camX * 0.095;
  const parScreenY = Math.max(-10, Math.min(10, camY * 0.02));

  // Distant faceted garden hills framing the cherry trees
  const farGardenH = Math.max(20, Math.round(ph * 0.42));
  const farGardenHills = helpers.getOrBuildPixelSprite('cherry_far_hills_v2', 260, farGardenH, (sCtx, _sw, sh) => {
    helpers.drawPixelMountainPeak(sCtx, 48, 10, sh, 52, 54, '#4a2454', '#361940', '#24102b', '#f472b6', 0);
    helpers.drawPixelMountainPeak(sCtx, 138, 5, sh, 60, 58, '#582b63', '#401e4a', '#291230', '#f9a8d4', 0);
    helpers.drawPixelMountainPeak(sCtx, 220, 11, sh, 46, 46, '#4a2454', '#361940', '#24102b', '#f472b6', 0);
  });
  helpers.drawTiledStripSmooth(ctx, farGardenHills, parFarX, h - farGardenH * px - parScreenY * 0.4, w, px);

  // 2. Layered Flowering Cherry Trees with Gnarled Dark Branches & 4-Shade Blossom Crowns
  const farCherryTree = helpers.getOrBuildPixelSprite('cherry_far_tree_v2', 42, 34, (sCtx) => {
    drawOrnamentalCherryTree(sCtx, helpers, 21, 33, 0.8);
  });

  const foreCherryTree = helpers.getOrBuildPixelSprite('cherry_fore_tree_v2', 56, 46, (sCtx) => {
    drawOrnamentalCherryTree(sCtx, helpers, 28, 45, 1.12);
  });

  const nearGardenH = Math.max(14, Math.round(ph * 0.22));
  const nearGardenTerrace = helpers.getOrBuildPixelSprite('cherry_near_terrace_v2', 240, nearGardenH, (sCtx, _sw, sh) => {
    helpers.drawPixelMountainPeak(sCtx, 42, 5, sh, 48, 48, '#33163b', '#240f2b', '#16081c', '#ec4899', 0);
    helpers.drawPixelMountainPeak(sCtx, 124, 2, sh, 54, 54, '#3b1a45', '#291130', '#18091f', '#f472b6', 0);
    helpers.drawPixelMountainPeak(sCtx, 200, 6, sh, 42, 42, '#33163b', '#240f2b', '#16081c', '#ec4899', 0);
  });

  const spanW = w + 160;
  for (let i = 0; i < 5; i++) {
    const sway = Math.round(Math.sin(t * (0.9 + (i % 3) * 0.2) + i * 1.9)) * px;
    const tx = helpers.wrapModFloat(i * (spanW / 5) - camX * 0.06, spanW) - 80 + sway;
    const ty = h - farGardenH * px * 0.72 - 14 * px + (i % 2) * 3 * px - parScreenY * 0.5;
    helpers.drawSpriteSmooth(ctx, farCherryTree, tx, ty, px);
  }

  helpers.drawTiledStripSmooth(ctx, nearGardenTerrace, parMidX, h - nearGardenH * px - parScreenY, w, px);

  let cascadeOriginX = w * 0.48;
  let cascadeOriginY = h * 0.44;
  for (let i = 0; i < 3; i++) {
    const localSway = Math.round(Math.sin(t * 1.15 + i * 2.4) * 1.5) * px;
    const tx = helpers.wrapModFloat(i * (spanW / 3) + 45 - parMidX, spanW) - 80 + localSway;
    const ty = h - nearGardenH * px - 34 * px + (i % 2) * 2 * px - parScreenY;
    if (i === 1) {
      cascadeOriginX = tx + 28 * px;
      cascadeOriginY = ty + 14 * px;
    }
    helpers.drawSpriteSmooth(ctx, foreCherryTree, tx, ty, px);
  }

  // 3. Delicate Spiral & Flutter Petal System
  const petalPink = helpers.getOrBuildPixelSprite('cherry_petal_pink_v2', 3, 2, (sCtx) => {
    sCtx.fillStyle = '#fbcfe8';
    sCtx.fillRect(0, 0, 2, 1);
    sCtx.fillStyle = '#ec4899';
    sCtx.fillRect(1, 1, 2, 1);
  });
  const petalWhite = helpers.getOrBuildPixelSprite('cherry_petal_white_v2', 2, 3, (sCtx) => {
    sCtx.fillStyle = '#ffffff';
    sCtx.fillRect(0, 0, 1, 2);
    sCtx.fillStyle = '#f9a8d4';
    sCtx.fillRect(1, 1, 1, 2);
  });

  for (let p = 0; p < 22; p++) {
    const depth = (p % 3) + 1;
    const cycle = (t * (0.045 + (p % 4) * 0.012) + p * 0.17) % 1;
    const spiralX = Math.sin(t * 1.8 + p * 1.3) * (10 + depth * 4);
    const flutterLift = Math.cos(t * 2.6 + p * 0.9) * 5;
    const pxX = helpers.wrapModFloat(
      (((p * 181 + 37) % 997) / 997) * w + spiralX + t * (6 + depth * 3) - camX * (0.04 * depth),
      w
    );
    const pxY = h * 0.16 + cycle * (h * 0.8) - flutterLift;
    const sprite = (p + Math.floor(t * 3)) % 2 === 0 ? petalPink : petalWhite;
    helpers.drawSpriteSmooth(ctx, sprite, pxX, pxY, px);
  }

  // 4. Signature Animation: Concentrated Blossom Cascade from Focal Flowering Tree Crown
  const sig = computeSignatureEventEnvelope(t, 24, 7.8, 3.6, isPreview);
  if (sig.active) {
    const p = sig.progress;
    for (let c = 0; c < 30; c++) {
      const birthOffset = (c / 30) * 0.45;
      const localP = (p - birthOffset) / (1 - birthOffset);
      if (localP <= 0 || localP >= 1) continue;

      const arcDir = (c % 2 === 0 ? 1 : -1) * (0.35 + ((c * 19) % 65) / 100);
      const horizontalArc = arcDir * localP * (w * 0.24) + Math.sin(localP * Math.PI * 3 + c) * 12;
      const verticalLiftAndFall =
        -Math.sin(Math.min(1, localP * 2.2) * Math.PI) * (h * 0.07) +
        localP * localP * (h * (0.36 + (c % 4) * 0.06));

      const cxPos = cascadeOriginX + horizontalArc;
      const cyPos = cascadeOriginY + verticalLiftAndFall;
      const sprite = c % 3 === 0 ? petalWhite : petalPink;
      helpers.drawSpriteSmooth(ctx, sprite, cxPos, cyPos, px);
    }
  }

  ctx.restore();
}

// ============================================================================
// #15 INDUSTRIAL SKYLINE (BEVELED FACTORY ARCHITECTURE, CRANE & STEAM PLUMES)
// ============================================================================
export function drawIndustrialSkylineBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX: number,
  camY: number,
  overridePx: number | undefined,
  helpers: SceneryBackdropHelpers
) {
  const t = nowMs * 0.001;
  const px = helpers.resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const isPreview = Math.min(w, h) <= 180;

  const sig = computeSignatureEventEnvelope(t, 26, 8.4, 4.2, isPreview);

  // 1. 8-Band Dithered Industrial Overcast Sky
  const skyLayer = helpers.getOrBuildStaticLayer('industrial_skyline_sky', 'v2', pw, ph, (pCtx, cw, ch) => {
    helpers.drawDitheredSkyBands(
      pCtx,
      cw,
      ch,
      ['#0c111a', '#141c29', '#1e293b', '#29374d', '#374861', '#475b75', '#5b708c', '#7388a3'],
      10
    );
  });

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (skyLayer) {
    ctx.drawImage(skyLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const parFarX = camX * 0.045;
  const parMidX = camX * 0.095;
  const parScreenY = Math.max(-10, Math.min(10, camY * 0.02));

  // Drifting industrial smog clouds
  const smogSpan = w + 180;
  for (let c = 0; c < 4; c++) {
    const smogSprite = helpers.getPixelCloudSprite(c, '#94a3b8', '#64748b', '#475569', '#1e293b');
    const cx = helpers.wrapModFloat(c * (smogSpan / 4) + t * (8 + c * 2) - parFarX * 0.5, smogSpan) - 90;
    const cy = h * (0.1 + (c % 2) * 0.09);
    helpers.drawSpriteSmooth(ctx, smogSprite, cx, cy, px);
  }

  // 2. High-Bit Lattice Tower Crane behind factory skyline
  const craneBaseX = Math.round(helpers.wrapModFloat(w * 0.34 - parFarX, w) / px) * px;
  const craneTopY = Math.round((h * 0.30 - parScreenY * 0.4) / px) * px;
  const craneBoomSwing = Math.round(Math.sin(t * 0.35 + (sig.active ? sig.progress * 1.8 : 0)) * 12) * px;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(craneBaseX, craneTopY, px * 4, Math.round(h * 0.48));
  ctx.fillStyle = '#475569';
  ctx.fillRect(craneBaseX, craneTopY, px, Math.round(h * 0.48));
  // Crane jib boom & counter-jib
  ctx.fillStyle = '#334155';
  ctx.fillRect(craneBaseX - px * 10, craneTopY + px * 2, px * 32 + craneBoomSwing, px * 2);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(craneBaseX - px * 10, craneTopY + px * 2, px * 32 + craneBoomSwing, px);
  // Trolley & hoist cable
  const trolleyX = craneBaseX + px * 16 + craneBoomSwing;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(trolleyX, craneTopY + px * 4, px, px * 10);
  ctx.fillRect(trolleyX - px, craneTopY + px * 14, px * 3, px * 2);

  // 3. Layered High-Detail Factory Buildings, Cooling Towers, Smokestacks & Window Grids
  const farSkylineH = Math.max(28, Math.round(ph * 0.52));
  const farFactoryStrip = helpers.getOrBuildPixelSprite('industrial_far_factories_v2', 260, farSkylineH, (sCtx, _sw, sh) => {
    const blocks = [
      { x: 2, w: 34, hFrac: 0.48, stack: true },
      { x: 38, w: 28, hFrac: 0.62, stack: false },
      { x: 68, w: 42, hFrac: 0.46, stack: true },
      { x: 112, w: 30, hFrac: 0.68, stack: true },
      { x: 144, w: 46, hFrac: 0.52, stack: false },
      { x: 192, w: 32, hFrac: 0.60, stack: true },
      { x: 226, w: 32, hFrac: 0.46, stack: false },
    ];
    for (const b of blocks) {
      const topY = Math.floor(sh * (1 - b.hFrac));
      // Main building mass with left lit edge & dark right shadow
      sCtx.fillStyle = '#1e293b';
      sCtx.fillRect(b.x, topY, b.w, sh - topY);
      sCtx.fillStyle = '#334155';
      sCtx.fillRect(b.x, topY, 3, sh - topY);
      sCtx.fillStyle = '#475569';
      sCtx.fillRect(b.x, topY, b.w, 1);

      if (b.stack) {
        // Tapered smokestack with hazard collar bands
        const sx = b.x + 8;
        sCtx.fillStyle = '#1e293b';
        sCtx.fillRect(sx, topY - 13, 4, 13);
        sCtx.fillStyle = '#475569';
        sCtx.fillRect(sx, topY - 13, 1, 13);
        sCtx.fillStyle = '#94a3b8';
        sCtx.fillRect(sx - 1, topY - 13, 6, 1);
        sCtx.fillRect(sx, topY - 9, 4, 1);
      }

      // Faint distant amber window rows
      sCtx.fillStyle = '#b45309';
      for (let wy = topY + 5; wy < sh - 6; wy += 5) {
        for (let wx = b.x + 5; wx < b.x + b.w - 5; wx += 6) {
          if ((wx + wy) % 2 === 0) {
            sCtx.fillRect(wx, wy, 2, 1);
          }
        }
      }
    }
  });

  const nearSkylineH = Math.max(24, Math.round(ph * 0.40));
  const nearFactoryStrip = helpers.getOrBuildPixelSprite('industrial_near_factories_v2', 260, nearSkylineH, (sCtx, _sw, sh) => {
    const mills = [
      { x: 4, w: 48, hFrac: 0.56, sawtooth: true },
      { x: 56, w: 40, hFrac: 0.72, sawtooth: false },
      { x: 100, w: 54, hFrac: 0.52, sawtooth: true },
      { x: 158, w: 44, hFrac: 0.76, sawtooth: false },
      { x: 206, w: 50, hFrac: 0.58, sawtooth: true },
    ];
    for (const m of mills) {
      const topY = Math.floor(sh * (1 - m.hFrac));
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(m.x, topY, m.w, sh - topY);
      // Left steel bevel & top cornice trim
      sCtx.fillStyle = '#1e293b';
      sCtx.fillRect(m.x, topY, 4, sh - topY);
      sCtx.fillStyle = '#334155';
      sCtx.fillRect(m.x, topY, m.w, 2);
      sCtx.fillStyle = '#64748b';
      sCtx.fillRect(m.x, topY, m.w, 1);

      if (m.sawtooth) {
        for (let sx = m.x + 2; sx < m.x + m.w - 8; sx += 9) {
          helpers.drawPixelMountainPeak(sCtx, sx + 3, topY - 4, topY, 3, 5, '#334155', '#1e293b', '#0f172a', '#64748b', 0);
        }
      }

      // Tall smokestack chimney with metallic rim
      const stX = m.x + Math.floor(m.w * 0.72);
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(stX, topY - 14, 5, 14);
      sCtx.fillStyle = '#334155';
      sCtx.fillRect(stX, topY - 14, 2, 14);
      sCtx.fillStyle = '#94a3b8';
      sCtx.fillRect(stX - 1, topY - 14, 7, 1);

      // Crisp 2-tone illuminated industrial window grids
      for (let wy = topY + 6; wy < sh - 5; wy += 5) {
        for (let wx = m.x + 6; wx < m.x + m.w - 6; wx += 6) {
          if ((wx + wy) % 3 !== 0) {
            sCtx.fillStyle = '#d97706';
            sCtx.fillRect(wx, wy, 3, 2);
            sCtx.fillStyle = '#fef08a';
            sCtx.fillRect(wx, wy, 1, 1);
          }
        }
      }
    }
  });

  helpers.drawTiledStripSmooth(ctx, farFactoryStrip, parFarX, h - farSkylineH * px - parScreenY * 0.4, w, px);
  helpers.drawTiledStripSmooth(ctx, nearFactoryStrip, parMidX, h - nearSkylineH * px - parScreenY, w, px);

  // 4. Sculpted Pixel Smoke Puff Sprites rising & bending with wind
  const smokeSprites = [0, 1, 2].map((tier) =>
    helpers.getOrBuildPixelSprite(`industrial_smoke_puff_t${tier}`, 12 + tier * 4, 8 + tier * 3, (sCtx, sw, sh) => {
      const cx = Math.round(sw * 0.5);
      const cy = Math.round(sh * 0.5);
      const r = Math.max(3, Math.round(sh * 0.42));
      helpers.drawPixelDisc(sCtx, cx - 2, cy, r, '#475569', true);
      helpers.drawPixelDisc(sCtx, cx + 2, cy + 1, r - 1, '#334155', true);
      helpers.drawPixelDisc(sCtx, cx - 1, cy - 1, Math.max(2, r - 1), '#94a3b8', true);
    })
  );

  const stackCount = 5;
  const windBend = 14 + Math.sin(t * 0.25) * 5;
  for (let s = 0; s < stackCount; s++) {
    const stackX = helpers.wrapModFloat(s * (w / stackCount) + 38 - parMidX, w);
    const stackTopY = h - nearSkylineH * px * (0.82 + (s % 3) * 0.12) - parScreenY;
    const plumeSpeed = 0.55 + (s % 3) * 0.18;
    for (let p = 0; p < 6; p++) {
      const age = ((t * plumeSpeed + p * 0.4 + s * 0.5) % 2.4) / 2.4;
      const puffX = stackX + age * age * windBend * px + Math.sin(t * 1.4 + p + s) * px * 2;
      const puffY = stackTopY - age * (h * 0.24);
      const tier = age < 0.35 ? 0 : age < 0.7 ? 1 : 2;
      ctx.save();
      ctx.globalAlpha = (1 - age) * 0.72;
      helpers.drawSpriteSmooth(ctx, smokeSprites[tier], puffX - (6 + tier * 2) * px, puffY - (4 + tier) * px, px);
      ctx.restore();
    }
  }

  // 5. Deliberate Non-Synchronised Warning Beacons on Individual Cycles
  for (let b = 0; b < 8; b++) {
    const bx = Math.round(helpers.wrapModFloat(b * (w / 8) + 22 - parMidX, w) / px) * px;
    const by = Math.round((h - nearSkylineH * px * (0.76 + (b % 3) * 0.14) - parScreenY) / px) * px;
    const period = 1.3 + (b % 5) * 0.47;
    const isLit = (t + b * 0.83) % period < period * 0.42 || (sig.active && b % 2 === 0);
    if (isLit) {
      ctx.fillStyle = b % 3 === 0 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(bx - px, by, px * 3, px);
      ctx.fillRect(bx, by - px, px, px * 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx, by, px, px);
    }
  }

  // 6. Signature Animation: Coordinated Multi-Facility Steam Venting Sequence
  const steamSprites = [0, 1, 2].map((tier) =>
    helpers.getOrBuildPixelSprite(`industrial_steam_puff_t${tier}`, 14 + tier * 4, 10 + tier * 3, (sCtx, sw, sh) => {
      const cx = Math.round(sw * 0.5);
      const cy = Math.round(sh * 0.5);
      const r = Math.max(3, Math.round(sh * 0.44));
      helpers.drawPixelDisc(sCtx, cx, cy + 1, r, '#94a3b8', true);
      helpers.drawPixelDisc(sCtx, cx - 1, cy, r, '#e2e8f0', true);
      helpers.drawPixelDisc(sCtx, cx - 1, cy - 1, Math.max(2, r - 2), '#ffffff');
    })
  );

  if (sig.active) {
    const p = sig.progress;
    const facilities = [
      { xFrac: 0.28, startP: 0.04, endP: 0.64, dirX: 1 },
      { xFrac: 0.68, startP: 0.32, endP: 0.94, dirX: -1 },
    ];
    for (let fIdx = 0; fIdx < facilities.length; fIdx++) {
      const f = facilities[fIdx];
      if (p < f.startP || p > f.endP) continue;
      const localU = (p - f.startP) / (f.endP - f.startP);
      const ventEnv = Math.sin(localU * Math.PI);
      const ventX = helpers.wrapModFloat(w * f.xFrac - parMidX, w);
      const ventY = Math.round(h - nearSkylineH * px * 0.72 - parScreenY);

      for (let j = 0; j < 8; j++) {
        const ju = j / 8;
        if (ju > localU * 1.3) break;
        const jx = ventX + f.dirX * ju * px * 16;
        const jy = ventY - ju * (h * 0.26) * ventEnv;
        const tier = ju < 0.35 ? 0 : ju < 0.7 ? 1 : 2;
        ctx.save();
        ctx.globalAlpha = (1 - ju * 0.7) * ventEnv * 0.88;
        helpers.drawSpriteSmooth(ctx, steamSprites[tier], jx - (7 + tier * 2) * px, jy - (5 + tier) * px, px);
        ctx.restore();
      }

      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(ventX - px * 3), ventY + px * 2, px * 6, px);
    }
  }

  ctx.restore();
}

// ============================================================================
// #17 RADIATION ZONE (RIBBED BREACHED DOME, HAZARD PYLONS & TOXIC VAPOUR)
// ============================================================================
export function drawRadiationZoneBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX: number,
  camY: number,
  overridePx: number | undefined,
  helpers: SceneryBackdropHelpers
) {
  const t = nowMs * 0.001;
  const px = helpers.resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const isPreview = Math.min(w, h) <= 180;

  const sig = computeSignatureEventEnvelope(t, 24, 7.6, 2.8, isPreview);

  // 1. 8-Band Dithered Contaminated Yellow-Green Sky
  const skyLayer = helpers.getOrBuildStaticLayer('radiation_zone_sky', 'v2', pw, ph, (pCtx, cw, ch) => {
    helpers.drawDitheredSkyBands(
      pCtx,
      cw,
      ch,
      ['#080d04', '#101807', '#1a260b', '#263810', '#354d16', '#48661d', '#5e8526', '#78a632'],
      10
    );
    // Dithered radioactive atmospheric glow pocket on horizon
    helpers.drawPixelDisc(pCtx, cw * 0.54, ch * 0.66, Math.round(Math.min(cw, ch) * 0.28), '#4d7c0f', true);
  });

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (skyLayer) {
    ctx.drawImage(skyLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const parFarX = camX * 0.04;
  const parMidX = camX * 0.085;
  const parScreenY = Math.max(-10, Math.min(10, camY * 0.02));

  // 2. Far Eroded Badlands & Mid Breached Containment Dome + Hazard Barrier Pylons
  const farBadlandsH = Math.max(18, Math.round(ph * 0.42));
  const farBadlands = helpers.getOrBuildPixelSprite('radiation_far_crags_v2', 240, farBadlandsH, (sCtx, _sw, sh) => {
    helpers.drawPixelMountainPeak(sCtx, 46, 10, sh, 46, 48, '#283b10', '#1c290b', '#111a06', '#84cc16', 0);
    helpers.drawPixelMountainPeak(sCtx, 134, 5, sh, 54, 52, '#314714', '#21300d', '#141f08', '#a3e635', 0);
    helpers.drawPixelMountainPeak(sCtx, 206, 12, sh, 40, 38, '#283b10', '#1c290b', '#111a06', '#84cc16', 0);
  });
  helpers.drawTiledStripSmooth(ctx, farBadlands, parFarX, h - farBadlandsH * px - parScreenY * 0.4, w, px);

  const wastelandH = Math.max(24, Math.round(ph * 0.36));
  const wastelandStrip = helpers.getOrBuildPixelSprite('radiation_wasteland_v2', 260, wastelandH, (sCtx, _sw, sh) => {
    const baseGroundY = Math.floor(sh * 0.52);

    // Breached ribbed concrete containment dome in middle distance
    const domeCx = 76;
    const domeCy = baseGroundY + 2;
    const domeR = 20;
    helpers.drawPixelDisc(sCtx, domeCx, domeCy, domeR, '#1e2912', false);
    helpers.drawPixelRing(sCtx, domeCx, domeCy, domeR, domeR, 1, '#4d7c0f', 0, Math.PI, Math.PI * 2);
    helpers.drawPixelRing(sCtx, domeCx, domeCy, domeR * 0.65, domeR, 1, '#365314', 0, Math.PI, Math.PI * 2);
    // Ruptured breach cavity & exposed steel rebar ribs at top of dome
    sCtx.fillStyle = '#263810';
    sCtx.fillRect(domeCx - 5, domeCy - domeR - 1, 10, 9);
    helpers.drawPixelLine(sCtx, domeCx - 5, domeCy - domeR + 4, domeCx - 2, domeCy - domeR - 2, '#94a3b8', 1);
    helpers.drawPixelLine(sCtx, domeCx + 4, domeCy - domeR + 4, domeCx + 1, domeCy - domeR - 2, '#94a3b8', 1);

    // Eroded wasteland foreground ridge
    helpers.drawPixelMountainPeak(sCtx, 38, baseGroundY - 4, sh, 44, 46, '#1f2e0d', '#141f08', '#0b1204', '#65a30d', 0);
    helpers.drawPixelMountainPeak(sCtx, 132, baseGroundY - 6, sh, 52, 52, '#24360f', '#172409', '#0c1404', '#84cc16', 0);
    helpers.drawPixelMountainPeak(sCtx, 218, baseGroundY - 4, sh, 44, 44, '#1f2e0d', '#141f08', '#0b1204', '#65a30d', 0);

    // Hazard-chevron barrier pylons & warning signs
    const pylons = [28, 138, 204];
    for (const px0 of pylons) {
      const py0 = baseGroundY - 12;
      sCtx.fillStyle = '#facc15';
      sCtx.fillRect(px0, py0, 4, 13);
      sCtx.fillStyle = '#090d16';
      for (let sy = py0 + 2; sy < py0 + 12; sy += 4) {
        sCtx.fillRect(px0, sy, 4, 2);
      }
      // Glowing amber/lime hazard beacon atop pylon
      sCtx.fillStyle = '#bef264';
      sCtx.fillRect(px0 + 1, py0 - 2, 2, 2);
    }

    // Gnarled dead wasteland tree silhouette
    helpers.drawPixelLine(sCtx, 172, baseGroundY - 2, 172, baseGroundY - 15, '#141f08', 2);
    helpers.drawPixelLine(sCtx, 172, baseGroundY - 10, 166, baseGroundY - 16, '#141f08', 1);
    helpers.drawPixelLine(sCtx, 172, baseGroundY - 12, 178, baseGroundY - 17, '#141f08', 1);
  });

  helpers.drawTiledStripSmooth(ctx, wastelandStrip, parMidX, h - wastelandH * px - parScreenY, w, px);

  // 3. Fluorescent Contaminated Ground Pools (react & brighten during Signature Vent)
  for (let pool = 0; pool < 4; pool++) {
    const poolX = Math.round(helpers.wrapModFloat(pool * (w / 4) + 40 - parMidX, w) / px) * px;
    const poolY = Math.round((h - wastelandH * px * (0.26 + (pool % 2) * 0.14) - parScreenY) / px) * px;
    const poolW = (18 + (pool % 2) * 8) * px;
    ctx.fillStyle = sig.active ? '#a3e635' : '#65a30d';
    ctx.fillRect(poolX - Math.round(poolW * 0.5), poolY, poolW, px * 2);
    ctx.fillStyle = '#ecfccb';
    ctx.fillRect(poolX - Math.round(poolW * 0.25), poolY, Math.round(poolW * 0.5), px);
  }

  // 4. Low-Lying Contaminated Vapour Cloud Sprites Creeping Horizontally Along the Ground
  for (let v = 0; v < 6; v++) {
    const vapourSprite = helpers.getPixelCloudSprite(v, '#ecfccb', '#bef264', '#84cc16', '#3f6212');
    const vx = helpers.wrapModFloat(
      v * ((w + 160) / 6) + t * (10 + (v % 3) * 4) - parMidX * 1.1,
      w + 160
    ) - 80;
    const vy = h - wastelandH * px * (0.34 + (v % 2) * 0.14) + Math.sin(t * 0.8 + v) * px * 2 - parScreenY;
    ctx.save();
    ctx.globalAlpha = 0.56;
    helpers.drawSpriteSmooth(ctx, vapourSprite, vx, vy, px);
    ctx.restore();
  }

  // 5. Signature Animation: Contaminated Ground Vent Plume Eruption & Collapsing Ground Haze
  if (sig.active) {
    const p = sig.progress;
    const ventX = Math.round(helpers.wrapModFloat(w * 0.54 - parMidX, w) / px) * px;
    const groundY = Math.round((h - wastelandH * px * 0.44 - parScreenY) / px) * px;
    const riseEnv = p < 0.55 ? Math.sin((p / 0.55) * (Math.PI * 0.5)) : Math.max(0.2, 1 - (p - 0.55) * 1.7);
    const spreadEnv = Math.min(1, p * 1.35);

    const toxicPuff = helpers.getOrBuildPixelSprite('radiation_vent_puff_v2', 20, 14, (sCtx, sw, sh) => {
      const cx = Math.round(sw * 0.5);
      const cy = Math.round(sh * 0.5);
      helpers.drawPixelDisc(sCtx, cx, cy + 1, 6, '#4d7c0f', true);
      helpers.drawPixelDisc(sCtx, cx - 2, cy, 5, '#84cc16', true);
      helpers.drawPixelDisc(sCtx, cx + 2, cy, 5, '#a3e635', true);
      helpers.drawPixelDisc(sCtx, cx, cy - 1, 3, '#ecfccb');
    });

    // Vertical swelling vent column
    for (let k = 0; k < 6; k++) {
      const ku = k / 5;
      const py = groundY - Math.round(ku * h * 0.22 * riseEnv);
      const pxOff = Math.round(Math.sin(t * 4 + k) * px * 3);
      ctx.save();
      ctx.globalAlpha = sig.intensity * (0.85 - ku * 0.3);
      helpers.drawSpriteSmooth(ctx, toxicPuff, ventX - 10 * px + pxOff, py - 7 * px, px);
      ctx.restore();
    }

    // Collapsing horizontal ground-hugging vapour blanket
    for (let s = -2; s <= 2; s++) {
      const sx = ventX + Math.round(s * spreadEnv * 18 * px);
      const sy = groundY - Math.round((1 - spreadEnv * 0.65) * h * 0.14 * riseEnv);
      ctx.save();
      ctx.globalAlpha = sig.intensity * 0.72;
      helpers.drawSpriteSmooth(ctx, toxicPuff, sx - 10 * px, sy - 7 * px, px);
      ctx.restore();
    }

    // Crisp chemical reaction sparks around vent fissure
    for (let c = 0; c < 8; c++) {
      const cx = Math.round((ventX + Math.sin(p * 8 + c * 1.7) * (24 * px * spreadEnv)) / px) * px;
      const cy = Math.round((groundY - Math.abs(Math.cos(p * 6 + c)) * (h * 0.22 * riseEnv)) / px) * px;
      ctx.fillStyle = c % 2 === 0 ? '#ecfccb' : '#bef264';
      ctx.fillRect(cx, cy, px * 2, px);
    }
  }

  ctx.restore();
}

// ============================================================================
// #20 RED GIANT — DYSON SPHERE (SCANLINE RED GIANT & ELLIPTICAL MEGASTRUCTURE)
// ============================================================================
export function drawRedGiantDysonSphereBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX: number,
  camY: number,
  overridePx: number | undefined,
  helpers: SceneryBackdropHelpers
) {
  const t = nowMs * 0.001;
  const px = helpers.resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const isPreview = Math.min(w, h) <= 180;

  const sig = computeSignatureEventEnvelope(t, 27, 9.0, 3.5, isPreview);

  const parStarX = Math.max(-20, Math.min(20, camX * 0.025));
  const parScreenY = Math.max(-10, Math.min(10, camY * 0.02));
  const starCx = Math.round(w * 0.52 - parStarX);
  const starCy = Math.round(h * 0.48 - parScreenY * 0.4);
  const starTexR = Math.max(24, Math.round(Math.min(pw, ph) * 0.39));
  const starScreenR = starTexR * px;

  // 1. 8-Band Deep Crimson Space Void
  const skyLayer = helpers.getOrBuildStaticLayer('red_giant_dyson_sky', 'v2', pw, ph, (pCtx, cw, ch) => {
    helpers.drawDitheredSkyBands(
      pCtx,
      cw,
      ch,
      ['#050102', '#0d0204', '#170407', '#24060b', '#30090f', '#210509', '#120305', '#060102'],
      10
    );
    for (let i = 0; i < 64; i++) {
      const sx = (i * 197 + 23) % cw;
      const sy = (i * 109 + 13) % ch;
      pCtx.fillStyle = i % 3 === 0 ? '#fca5a5' : '#cbd5e1';
      pCtx.fillRect(sx, sy, 1, 1);
    }
  });

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (skyLayer) {
    ctx.drawImage(skyLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  // 2. High-Bit Scanline-Shaded Colossal Close Red Giant Star & Rear Dyson Shell Arch Sprite
  const starSpriteSz = Math.round(starTexR * 2.7);
  const redGiantSprite = helpers.getOrBuildPixelSprite(
    `red_giant_dyson_star_${starTexR}`,
    starSpriteSz,
    starSpriteSz,
    (sCtx, sw, sh) => {
      const cx = Math.round(sw * 0.5);
      const cy = Math.round(sh * 0.5);

      // Rear Dyson megastructure polar ribs & collector arches behind the star
      helpers.drawPixelRing(sCtx, cx, cy, starTexR * 1.26, starTexR * 0.46, 3, '#1e293b', -0.24, Math.PI, Math.PI * 2);
      helpers.drawPixelRing(sCtx, cx, cy, starTexR * 1.26, starTexR * 0.46, 1, '#ea580c', -0.24, Math.PI, Math.PI * 2);
      helpers.drawPixelRing(sCtx, cx, cy, starTexR * 1.18, starTexR * 0.52, 3, '#1e293b', 0.28, Math.PI, Math.PI * 2);
      helpers.drawPixelRing(sCtx, cx, cy, starTexR * 1.18, starTexR * 0.52, 1, '#f97316', 0.28, Math.PI, Math.PI * 2);

      // Outer crimson atmospheric corona halos
      helpers.drawPixelDisc(sCtx, cx, cy, Math.round(starTexR * 1.18), '#450a0a', true);
      helpers.drawPixelDisc(sCtx, cx, cy, Math.round(starTexR * 1.08), '#7f1d1d', true);

      // Spherical scanline Red Giant photosphere with convective granulation & magnetic starspots
      const r2 = starTexR * starTexR;
      for (let dy = -starTexR; dy <= starTexR; dy++) {
        const maxDx = Math.floor(Math.sqrt(r2 - dy * dy));
        for (let dx = -maxDx; dx <= maxDx; dx++) {
          const distFrac = Math.sqrt(dx * dx + dy * dy) / starTexR;
          const conv = (Math.sin(dx * 0.28) + Math.cos(dy * 0.28)) * 0.06;
          const grain = ((dx * 11 + dy * 7) & 3) * 0.035;
          const v = distFrac + conv + grain;
          sCtx.fillStyle =
            v < 0.28
              ? '#fde047'
              : v < 0.52
                ? '#fb923c'
                : v < 0.74
                  ? '#ea580c'
                  : v < 0.90
                    ? '#dc2626'
                    : '#991b1b';
          sCtx.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }

      // Incandescent scarlet-orange chromosphere rim
      helpers.drawPixelRing(sCtx, cx, cy, starTexR + 1, starTexR + 1, 1, '#fb923c', 0, 0, Math.PI * 2);
    }
  );

  helpers.drawSpriteSmooth(
    ctx,
    redGiantSprite,
    starCx - (starSpriteSz * px) * 0.5,
    starCy - (starSpriteSz * px) * 0.5,
    px
  );

  // 3. Slow Organic Stellar Convection Upwellings & Dark Magnetic Starspots across the close star
  for (let cell = 0; cell < 26; cell++) {
    const angle = cell * 1.37 + Math.sin(t * 0.22 + cell * 0.7) * 0.28;
    const distFrac = 0.14 + ((cell * 41) % 74) / 100;
    const cx = Math.round((starCx + Math.cos(angle) * starScreenR * distFrac) / px) * px;
    const cy = Math.round((starCy + Math.sin(angle) * starScreenR * distFrac) / px) * px;
    ctx.fillStyle =
      cell % 4 === 0
        ? '#7f1d1d'
        : cell % 3 === 0
          ? '#fde047'
          : cell % 2 === 0
            ? '#fb923c'
            : '#dc2626';
    ctx.fillRect(cx - px, cy, px * 3, px * 2);
  }

  // 4. Signature Animation (Between Star & Foreground Dyson Rings): Colossal Red-Giant Prominence
  if (sig.active) {
    const p = sig.progress;
    const promAngle = -Math.PI * 0.22;
    const maxOut = starScreenR * 0.48 * Math.sin(Math.min(1, p * 1.2) * Math.PI);

    for (let arm = 0; arm < 3; arm++) {
      const steps = 32;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        if (u > Math.min(1, p * 1.4)) break;
        const theta =
          promAngle +
          (u - 0.3) * (0.46 + arm * 0.12) +
          Math.sin(u * Math.PI * 2 + t * 0.8) * 0.08;
        const rOut = starScreenR * 0.96 + Math.sin(u * Math.PI * 0.92) * maxOut * (1 - arm * 0.14);
        const pxX = Math.round((starCx + Math.cos(theta) * rOut) / px) * px;
        const pxY = Math.round((starCy + Math.sin(theta) * rOut) / px) * px;
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(pxX - px, pxY - px, px * 3, px * 3);
        ctx.fillStyle = u < 0.35 ? '#fef08a' : '#fb923c';
        ctx.fillRect(pxX, pxY, px * 2, px * 2);
      }
    }
  }

  // 5. Enormous Artificial Dyson Sphere Megastructure Framing & Crossing the Close Red Giant
  const innerRimColor = sig.active && sig.intensity > 0.35 ? '#fde047' : '#f97316';

  // Foreground Curved Dyson Meridian Polar Ribs (with open central equatorial gap)
  const polarRibCount = 7;
  for (let r = 0; r < polarRibCount; r++) {
    const ribPhase = (r / polarRibCount + t * 0.008 - camX * 0.00008) % 1;
    const angle = (ribPhase - 0.5) * Math.PI * 0.88;
    const ribX = Math.round((starCx + Math.sin(angle) * starScreenR * 1.08) / px) * px;
    const ribW = Math.max(px * 3, Math.round(Math.cos(angle) * 7) * px);

    for (let seg = 0; seg < 5; seg++) {
      if (seg === 2) continue; // Open central gap revealing the Red Giant core
      const segTop = Math.round((seg / 5) * h / px) * px;
      const segH = Math.round(((h / 5) * 0.76) / px) * px;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(ribX - Math.round(ribW * 0.5), segTop, ribW, segH);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ribX - Math.round(ribW * 0.5) + px, segTop, Math.max(px, ribW - px * 2), segH);
      // Inner star-facing red-orange structural reflection
      ctx.fillStyle = innerRimColor;
      ctx.fillRect(ribX - Math.round(ribW * 0.5), segTop, px, segH);
      ctx.fillRect(ribX + Math.round(ribW * 0.5) - px, segTop, px, segH);
    }
  }

  // Beveled Dyson Collector Panel Sprites travelling along two counter-rotating orbital tracks
  const panelSprite = helpers.getOrBuildPixelSprite('dyson_collector_panel_v2', 24, 10, (sCtx, sw, sh) => {
    sCtx.fillStyle = '#090d16';
    sCtx.fillRect(0, 0, sw, sh);
    sCtx.fillStyle = '#1e293b';
    sCtx.fillRect(1, 1, sw - 2, sh - 2);
    // Solar-collector array sub-cells
    sCtx.fillStyle = '#0f172a';
    for (let x = 3; x < sw - 4; x += 5) {
      sCtx.fillRect(x, 2, 4, sh - 4);
    }
    // Star-heated orange top/bottom collector bevels
    sCtx.fillStyle = '#ea580c';
    sCtx.fillRect(0, 0, sw, 1);
    sCtx.fillRect(0, sh - 1, sw, 1);
    // Glowing energy core node
    sCtx.fillStyle = '#fb923c';
    sCtx.fillRect(2, 4, sw - 4, 2);
    sCtx.fillStyle = '#fef08a';
    sCtx.fillRect(10, 4, 4, 2);
  });

  const rings = [
    { yFrac: 0.35, tiltY: 0.14, speed: 18, gapMod: 3 },
    { yFrac: 0.63, tiltY: -0.12, speed: -24, gapMod: 4 },
  ];

  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const ring = rings[rIdx];
    const span = w + 160;
    const panelScreenW = 24 * px;
    const segCount = Math.max(7, Math.ceil(span / (panelScreenW + px * 8)));

    // Continuous curved orbital guide rail across the star
    for (let gx = 0; gx < pw; gx += 2) {
      const screenX = gx * px;
      const normX = (screenX - w * 0.5) / (w * 0.5);
      const railY = Math.round((h * ring.yFrac + (normX * normX - 0.3) * h * ring.tiltY + 4 * px) / px) * px;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(screenX, railY, px * 2, px * 2);
      ctx.fillStyle = innerRimColor;
      ctx.fillRect(screenX, railY, px * 2, px);
    }

    for (let s = 0; s < segCount; s++) {
      if (s % ring.gapMod === 0) continue;
      const rawX = helpers.wrapModFloat(
        s * (span / segCount) + t * ring.speed - camX * (0.06 + rIdx * 0.04),
        span
      ) - 80;
      const normX = (rawX - w * 0.5) / (w * 0.5);
      const curveY = h * ring.yFrac + (normX * normX - 0.3) * h * ring.tiltY;
      helpers.drawSpriteSmooth(ctx, panelSprite, rawX, curveY, px);
    }

    // Track-mounted maintenance carriage travelling independently along the orbital ring
    const carriageX = helpers.wrapModFloat(t * (-ring.speed * 1.65) + rIdx * 190 - camX * 0.08, w);
    const cNormX = (carriageX - w * 0.5) / (w * 0.5);
    const carriageY = Math.round((h * ring.yFrac + (cNormX * cNormX - 0.3) * h * ring.tiltY - px * 3) / px) * px;
    ctx.fillStyle = '#334155';
    ctx.fillRect(Math.round(carriageX / px) * px, carriageY, px * 6, px * 3);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(Math.round(carriageX / px) * px + px * 2, carriageY + px, px * 2, px);
  }

  ctx.restore();
}

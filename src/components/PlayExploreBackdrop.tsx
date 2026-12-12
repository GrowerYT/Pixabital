import React, { useEffect, useRef } from 'react';

interface StarSeed {
  rx: number;
  ry: number;
  layer: 0 | 1 | 2;
  colorIndex: number;
  phase: number;
  twinkleSpeed: number;
  sparkle: boolean;
}

interface IslandSeed {
  rx: number;
  yOffset: number;
  width: number;
  spireHeight: number;
  hasSpire: boolean;
  accentCyan: boolean;
}

const STAR_COUNT = 88;
const STARS: StarSeed[] = Array.from({ length: STAR_COUNT }, (_, i) => ({
  rx: ((i * 197 + 43) % 997) / 997,
  ry: ((i * 313 + 71) % 853) / 997,
  layer: (i % 3) as 0 | 1 | 2,
  colorIndex: i % 12,
  phase: (i * 1.37) % (Math.PI * 2),
  twinkleSpeed: 1.4 + (i % 5) * 0.45,
  sparkle: i % 11 === 0,
}));

const ISLANDS: IslandSeed[] = [
  { rx: 0.08, yOffset: -6, width: 26, spireHeight: 11, hasSpire: true, accentCyan: true },
  { rx: 0.28, yOffset: 3, width: 22, spireHeight: 0, hasSpire: false, accentCyan: false },
  { rx: 0.49, yOffset: -8, width: 32, spireHeight: 14, hasSpire: true, accentCyan: true },
  { rx: 0.71, yOffset: 2, width: 24, spireHeight: 9, hasSpire: true, accentCyan: false },
  { rx: 0.89, yOffset: -4, width: 20, spireHeight: 0, hasSpire: false, accentCyan: true },
];

const SKY_BANDS = [
  { stop: 0.0, color: '#030714' },
  { stop: 0.22, color: '#060d22' },
  { stop: 0.46, color: '#0a1638' },
  { stop: 0.7, color: '#10214d' },
  { stop: 0.88, color: '#152b5e' },
] as const;

function drawDitheredPixelSky(
  ctx: CanvasRenderingContext2D,
  gw: number,
  gh: number
): void {
  for (let y = 0; y < gh; y++) {
    const ny = y / Math.max(1, gh - 1);
    let bandIdx = 0;
    for (let b = 0; b < SKY_BANDS.length - 1; b++) {
      if (ny >= SKY_BANDS[b].stop) bandIdx = b;
    }
    const cur = SKY_BANDS[bandIdx];
    const next = SKY_BANDS[Math.min(SKY_BANDS.length - 1, bandIdx + 1)];
    const bandSpan = Math.max(0.05, next.stop - cur.stop);
    const localT = (ny - cur.stop) / bandSpan;

    ctx.fillStyle = cur.color;
    ctx.fillRect(0, y, gw, 1);

    // Classic 2x2 pixel ordered dither along sky band transitions
    if (next !== cur && localT > 0.72) {
      ctx.fillStyle = next.color;
      const step = localT > 0.86 ? 2 : 4;
      const offset = (y % 2) * (step / 2);
      for (let x = offset; x < gw; x += step) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

function drawDitherNebulaCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  coreColor: string,
  outerColor: string
): void {
  const minX = Math.max(0, Math.floor(cx - rx));
  const maxX = Math.ceil(cx + rx);
  const minY = Math.max(0, Math.floor(cy - ry));
  const maxY = Math.ceil(cy + ry);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      // Stepped checkerboard dither keeps cosmic clouds 100% pixel-art faithful
      if (d2 < 0.28) {
        if ((x + y) % 2 === 0 || d2 < 0.14) {
          ctx.fillStyle = coreColor;
          ctx.fillRect(x, y, 1, 1);
        }
      } else if (d2 < 0.65) {
        if ((x + y) % 2 === 0 && x % 2 === 0) {
          ctx.fillStyle = outerColor;
          ctx.fillRect(x, y, 1, 1);
        }
      } else if ((x + y) % 4 === 0 && (x % 3 === 0)) {
        ctx.fillStyle = outerColor;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

function drawPixelExoplanet(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  timeSec: number
): void {
  // Back ring pixels (upper arc)
  for (let angle = -Math.PI; angle <= 0; angle += 0.14) {
    const ox = Math.round(cx + Math.cos(angle) * r * 1.85);
    const oy = Math.round(cy + Math.sin(angle) * r * 0.42 - Math.cos(angle) * 2);
    ctx.fillStyle = '#6366f1';
    ctx.fillRect(ox, oy, 1, 1);
  }

  // Pixelated shaded planet sphere
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const light = (-dx * 0.7 - dy * 0.6) / r;
      let col = '#1e1b4b';
      if (light > 0.58) {
        col = '#67e8f9';
      } else if (light > 0.24) {
        col = (dx + dy) % 2 === 0 ? '#38bdf8' : '#2563eb';
      } else if (light > -0.1) {
        col = '#1d4ed8';
      } else if (light > -0.4) {
        col = (dx + dy) % 2 === 0 ? '#312e81' : '#1e1b4b';
      }
      ctx.fillStyle = col;
      ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }

  // Front ring pixels (lower arc)
  for (let angle = 0; angle <= Math.PI; angle += 0.12) {
    const ox = Math.round(cx + Math.cos(angle) * r * 1.85);
    const oy = Math.round(cy + Math.sin(angle) * r * 0.42 - Math.cos(angle) * 2);
    ctx.fillStyle = Math.abs(Math.cos(angle)) < 0.65 ? '#7dd3fc' : '#a5b4fc';
    ctx.fillRect(ox, oy, 1, 1);
  }

  // Tiny orbiting icy pixel moon
  const moonX = Math.round(cx + Math.cos(timeSec * 0.35) * (r * 2.1));
  const moonY = Math.round(cy + Math.sin(timeSec * 0.35) * (r * 0.62));
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(moonX, moonY, 2, 2);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillRect(moonX + 1, moonY + 1, 1, 1);
}

export function renderCosmicPixelBackdropFrame(
  ctx: CanvasRenderingContext2D,
  gw: number,
  gh: number,
  nowMs: number
): void {
  const t = nowMs * 0.001;
  ctx.imageSmoothingEnabled = false;

  // 1. Ordered-dither stepped cosmic sky
  drawDitheredPixelSky(ctx, gw, gh);

  // 2. Drifting pixel-art nebula clouds
  const driftA = Math.round(Math.sin(t * 0.18) * 6);
  const driftB = Math.round(Math.cos(t * 0.14) * 5);
  drawDitherNebulaCluster(
    ctx,
    Math.round(gw * 0.23) + driftA,
    Math.round(gh * 0.27),
    Math.max(16, Math.round(gw * 0.18)),
    Math.max(10, Math.round(gh * 0.14)),
    'rgba(56, 189, 248, 0.22)',
    'rgba(37, 99, 235, 0.16)'
  );
  drawDitherNebulaCluster(
    ctx,
    Math.round(gw * 0.72) - driftB,
    Math.round(gh * 0.46),
    Math.max(18, Math.round(gw * 0.21)),
    Math.max(12, Math.round(gh * 0.16)),
    'rgba(168, 85, 247, 0.2)',
    'rgba(99, 102, 241, 0.14)'
  );

  // 3. Multi-layer parallax pixel starfield
  for (let i = 0; i < STARS.length; i++) {
    const st = STARS[i];
    const speed = st.layer === 0 ? 0.8 : st.layer === 1 ? 1.8 : 3.2;
    const rawX = (st.rx * gw - t * speed) % (gw + 4);
    const sx = Math.round(rawX < -2 ? rawX + gw + 4 : rawX);
    const sy = Math.round(st.ry * (gh * 0.82));
    const pulse = 0.5 + 0.5 * Math.sin(t * st.twinkleSpeed + st.phase);

    if (pulse < 0.22 && st.layer === 0) continue;

    let color = '#e2e8f0';
    if (st.colorIndex === 0 || st.colorIndex === 6) color = '#7dd3fc';
    else if (st.colorIndex === 3) color = '#fde047';
    else if (st.colorIndex === 9) color = '#d8b4fe';
    else if (pulse < 0.52) color = '#64748b';

    ctx.fillStyle = color;
    ctx.fillRect(sx, sy, 1, 1);

    // 4-point pixel sparkle cross on foreground bright stars
    if (st.sparkle && pulse > 0.74) {
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(sx - 1, sy, 1, 1);
      ctx.fillRect(sx + 1, sy, 1, 1);
      ctx.fillRect(sx, sy - 1, 1, 1);
      ctx.fillRect(sx, sy + 1, 1, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, 1, 1);
    }
  }

  // 4. Periodic Pixel-Art Shooting Star (Option 1)
  const meteorCycle = t % 5.2;
  if (meteorCycle < 1.15) {
    const p = meteorCycle / 1.15;
    const headX = Math.round(gw * 0.14 + p * gw * 0.52);
    const headY = Math.round(gh * 0.1 + p * gh * 0.22);
    const tailColors = ['#ffffff', '#bae6fd', '#38bdf8', '#2563eb', '#1e3a8a'];
    for (let step = 0; step < tailColors.length; step++) {
      ctx.fillStyle = tailColors[step];
      ctx.fillRect(headX - step * 2, headY - step, step === 0 ? 2 : 1, 1);
    }
  }

  // 5. Pixel-Art Ringed Exoplanet on Upper-Right Horizon
  const planetR = Math.max(8, Math.min(14, Math.round(Math.min(gw, gh) * 0.085)));
  const planetX = Math.round(gw * 0.81);
  const planetY = Math.round(gh * 0.22 + Math.round(Math.sin(t * 0.65)));
  drawPixelExoplanet(ctx, planetX, planetY, planetR, t);

  // 6. Distant Pixel-Art Floating Sky-Islands & Blinking Realm Beacons (Option 1)
  const horizonY = Math.round(gh * 0.81);
  for (let idx = 0; idx < ISLANDS.length; idx++) {
    const isl = ISLANDS[idx];
    const scrollX = (isl.rx * gw - t * 1.4) % (gw + 40);
    const ix = Math.round(scrollX < -34 ? scrollX + gw + 40 : scrollX);
    const iy = horizonY + isl.yOffset + Math.round(Math.sin(t * 0.9 + idx) * 1);

    // Floating stepped island deck & tapered rock keel
    ctx.fillStyle = '#0b1533';
    ctx.fillRect(ix, iy, isl.width, 3);
    ctx.fillRect(ix + 3, iy + 3, Math.max(4, isl.width - 6), 3);
    ctx.fillRect(ix + 6, iy + 6, Math.max(2, isl.width - 12), 2);

    // Pixel rim highlight
    ctx.fillStyle = isl.accentCyan ? '#38bdf8' : '#a78bfa';
    ctx.fillRect(ix + 1, iy, isl.width - 2, 1);

    // Distant spire tower & blinking pixel realm beacon
    if (isl.hasSpire && isl.spireHeight > 0) {
      const tx = ix + Math.floor(isl.width * 0.42);
      ctx.fillStyle = '#091129';
      ctx.fillRect(tx, iy - isl.spireHeight, 4, isl.spireHeight);
      ctx.fillRect(tx + 1, iy - isl.spireHeight - 3, 2, 3);

      // Tiny lit windows
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(tx + 1, iy - Math.floor(isl.spireHeight * 0.55), 1, 1);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(tx + 2, iy - Math.floor(isl.spireHeight * 0.3), 1, 1);

      // Rhythmic blinking orbital beacon pixel
      const blinkOn = Math.sin(t * 3.1 + idx * 1.7) > 0;
      ctx.fillStyle = blinkOn ? (isl.accentCyan ? '#67e8f9' : '#fde047') : '#1e3a8a';
      ctx.fillRect(tx + 1, iy - isl.spireHeight - 4, 2, 1);
    }
  }

  // 7. Bottom Pixel Horizon Grounding Trim
  ctx.fillStyle = '#040919';
  ctx.fillRect(0, gh - Math.max(8, Math.round(gh * 0.08)), gw, Math.max(8, Math.round(gh * 0.08)));
  ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.fillRect(0, gh - Math.max(8, Math.round(gh * 0.08)), gw, 1);
}

export const PlayExploreBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastDrawMs = 0;
    let gridW = 160;
    let gridH = 110;

    const syncBufferSize = () => {
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(200, Math.round(rect.width || window.innerWidth || 360));
      const cssH = Math.max(200, Math.round(rect.height || window.innerHeight || 560));
      const pixelStep = Math.max(3, Math.min(5, Math.round(Math.min(cssW, cssH) / 150)));
      gridW = Math.max(112, Math.min(300, Math.round(cssW / pixelStep)));
      gridH = Math.max(84, Math.min(240, Math.round(cssH / pixelStep)));
      if (canvas.width !== gridW) canvas.width = gridW;
      if (canvas.height !== gridH) canvas.height = gridH;
    };

    syncBufferSize();
    renderCosmicPixelBackdropFrame(ctx, gridW, gridH, performance.now());

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncBufferSize();
            renderCosmicPixelBackdropFrame(ctx, gridW, gridH, performance.now());
          })
        : null;
    observer?.observe(canvas);

    if (!prefersReducedMotion) {
      const tick = (now: number) => {
        rafId = window.requestAnimationFrame(tick);
        if (typeof document !== 'undefined' && document.hidden) return;
        // ~18 FPS authentic crisp pixel-art step cadence & low battery usage
        if (now - lastDrawMs < 55) return;
        lastDrawMs = now;
        renderCosmicPixelBackdropFrame(ctx, gridW, gridH, now);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="hub-play-cosmic-backdrop"
      aria-hidden="true"
      className="pixelated absolute inset-0 w-full h-full pointer-events-none select-none z-0"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

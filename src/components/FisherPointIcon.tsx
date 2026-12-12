import React from 'react';

export const FISHER_POINT_ICON_RESOLUTION = 26;

// 26x26 pixel-grid Cosmic-Aquatic Fisher Point (Fp) Emblem Texture
// Palette codes:
// '.' = transparent
// 'O' = #050d1a (deep abyssal outline)
// 'N' = #0a182e (midnight cosmic-navy core)
// 'I' = #112a4d (deep pelagic indigo core highlight)
// 'D' = #0c4a6e (darkdepth bevel shadow)
// 'B' = #0284c7 (ocean azure faceted rim)
// 'C' = #06b6d4 (shallow aqua cyan rim)
// 'L' = #67e8f9 (luminous seafoam highlight)
// 'W' = #ecfeff (specular water-glint highlight)
// 'A' = #b45309 (warm antique-gold letter shadow)
// 'G' = #fbbf24 (trophy gold FP monogram)
// 'Y' = #fef08a (bright sun-gold top highlight)
const FISHER_POINT_26BIT_ROWS: readonly string[] = [
  '........OOOOOOOOOO........',
  '......OOLLLLWWLLLLOO......',
  '....OOLLWWWWWWWWWWLLOO....',
  '...OLLWWCCCCWWCCCCWWLLO...',
  '..OLWWCCBBBBLLBBBBCCWWLO..',
  '.OLWCCBBDDDDDDDDDDBBCCWLO.',
  '.OLCBBDDOOOOOOOOOODDBBCLO.',
  '.OLCBDDONNIIWWIIINODDBCLO.',
  'OLWCBDONYYYYYYNYYYYYNDBCLO',
  'OLCBDDONGGGGGGNGGGGGGNBCLO',
  'OLCBDDONGGAANNNGGAAGGNBCLO',
  'OLCBDDONGGAANNNGGAAGGNBCLO',
  'OLCBDDONYYYYYANGGGGGGNBCLO',
  'OLCBDDONGGGGGANYYYYYGNBCLO',
  'OLCBDDONGGAANNNGGAANNNBCLO',
  'OLCBDDONGGAANNNGGAANNNBCLO',
  'OLCBDDONGGAANNNGGAANNNBCLO',
  'OLCBDDONAANNNNNAANNNNNBCLO',
  '.OLCBDONNCLNNCLLNNCLNNCLO.',
  '.OLCBBDDOOOOOOOOOODDBBCLO.',
  '.OLWCCBBDDDDDDDDDDBBCCWLO.',
  '..OLWWCCBBBBBBBBBBCCWWLO..',
  '...OLLWWCCCCCCCCCCWWLLO...',
  '....OOLLCCBBBBBBCCLLOO....',
  '......OOBBBBBBBBBBOO......',
  '........OOOOOOOOOO........',
];

const FISHER_POINT_PALETTE: Record<string, string> = {
  O: '#050d1a',
  N: '#0a182e',
  I: '#112a4d',
  D: '#0c4a6e',
  B: '#0284c7',
  C: '#06b6d4',
  L: '#67e8f9',
  W: '#ecfeff',
  A: '#b45309',
  G: '#fbbf24',
  Y: '#fef08a',
};

export function getFisherPoint26BitGrid(): {
  width: number;
  height: number;
  rows: readonly string[];
  palette: Record<string, string>;
} {
  return {
    width: FISHER_POINT_ICON_RESOLUTION,
    height: FISHER_POINT_ICON_RESOLUTION,
    rows: FISHER_POINT_26BIT_ROWS,
    palette: FISHER_POINT_PALETTE,
  };
}

let cachedFisherPointDataUrl: string | null = null;

export function getFisherPointIconDataUrl(): string {
  if (cachedFisherPointDataUrl) return cachedFisherPointDataUrl;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = FISHER_POINT_ICON_RESOLUTION;
    canvas.height = FISHER_POINT_ICON_RESOLUTION;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      for (let y = 0; y < FISHER_POINT_ICON_RESOLUTION; y++) {
        const row = FISHER_POINT_26BIT_ROWS[y] ?? '';
        for (let x = 0; x < FISHER_POINT_ICON_RESOLUTION; x++) {
          const ch = row[x];
          const color = ch ? FISHER_POINT_PALETTE[ch] : undefined;
          if (color) {
            ctx.fillStyle = color;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      if (typeof canvas.toDataURL === 'function') {
        cachedFisherPointDataUrl = canvas.toDataURL();
        return cachedFisherPointDataUrl;
      }
    }
  }
  return '';
}

interface FisherPointIconProps {
  className?: string;
  size?: number;
  title?: string;
}

/**
 * 26x26 crisp pixel-grid Cosmic-Aquatic Fisher Point (Fp) emblem texture.
 */
export const FisherPointIcon: React.FC<FisherPointIconProps> = ({
  className = 'w-4 h-4',
  size,
  title = 'Fisher Points (Fp)',
}) => {
  return (
    <svg
      viewBox="0 0 26 26"
      width={size}
      height={size}
      role="img"
      aria-label={title}
      shapeRendering="crispEdges"
      className={`inline-block select-none shrink-0 pixelated ${className}`}
    >
      <title>{title}</title>
      {FISHER_POINT_26BIT_ROWS.map((row, y) => {
        const spans: Array<{ x: number; w: number; color: string }> = [];
        let x = 0;
        while (x < FISHER_POINT_ICON_RESOLUTION) {
          const ch = row[x];
          const color = ch ? FISHER_POINT_PALETTE[ch] : undefined;
          if (!color) {
            x += 1;
            continue;
          }
          let w = 1;
          while (x + w < FISHER_POINT_ICON_RESOLUTION && row[x + w] === ch) {
            w += 1;
          }
          spans.push({ x, w, color });
          x += w;
        }
        return spans.map((s) => (
          <rect key={`${y}-${s.x}`} x={s.x} y={y} width={s.w} height={1} fill={s.color} />
        ));
      })}
    </svg>
  );
};

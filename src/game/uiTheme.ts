/**
 * Single-Source Cosmic Aether Theme Palette for Canvas2D In-World UI & Overlays.
 * Mirrors the CSS custom properties in src/index.css so all DOM windows and
 * Canvas2D banners, nameplates, seed timers, reticles, reach rings, and ghost
 * previews share the exact same Deep Cosmic Slate & Frosted Aether Glass rule.
 */
export const COSMIC_AETHER_CANVAS = {
  // 60% Deep Cosmic Slate hull fills
  hullTop: 'rgba(13, 24, 48, 0.92)',
  hullBottom: 'rgba(8, 16, 34, 0.96)',
  wellFill: 'rgba(6, 12, 26, 0.84)',
  adminHullTop: 'rgba(22, 26, 46, 0.94)',
  adminHullBottom: 'rgba(13, 17, 34, 0.97)',

  // 30% Frosted Aether Glass structural chrome & high-contrast typography
  borderPrimary: '#36628f',
  borderSubtle: 'rgba(96, 152, 206, 0.42)',
  frostSpecular: 'rgba(210, 238, 255, 0.28)',
  textPrimary: '#ecf6ff',
  textMuted: '#96b7d8',
  textOutline: '#060c1a',

  // 10% Harmonized Semantic Aether Accents
  cyan: '#38bdf8',
  cyanSoft: 'rgba(56, 189, 248, 0.18)',
  cyanRing: 'rgba(125, 211, 252, 0.34)',
  emerald: '#34d399',
  emeraldSoft: 'rgba(52, 211, 153, 0.2)',
  gold: '#f5b942',
  goldText: '#fde68a',
  goldSoft: 'rgba(245, 185, 66, 0.2)',
  teal: '#2dd4bf',
  coral: '#f87171',
  coralSoft: 'rgba(248, 113, 113, 0.2)',
  coralStrong: '#ef4444',
} as const;

export const COSMIC_FONT_FAMILIES = {
  display: '"Pixelify Sans", "Plus Jakarta Sans", system-ui, sans-serif',
  ui: '"Plus Jakarta Sans", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
} as const;

export const COSMIC_CANVAS_FONTS = {
  display: (px: number, weight: 600 | 700 = 700) =>
    `${weight} ${px}px ${COSMIC_FONT_FAMILIES.display}`,
  ui: (px: number, weight: 500 | 600 | 700 = 600) =>
    `${weight} ${px}px ${COSMIC_FONT_FAMILIES.ui}`,
  mono: (px: number, weight: 600 | 700 = 700) =>
    `${weight} ${px}px ${COSMIC_FONT_FAMILIES.mono}`,
} as const;

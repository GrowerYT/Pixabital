# Deep Skill 02: Pixel-Art Visuals, Canvas Rendering, Modular Avatars & Audio

> Covers Skills 5–8: Pixel-Art Direction, 2D Canvas Pipeline, Live Modular Character Avatars, Game Feel & Procedural Audio.

---

## 1. Crisp Pixel-Art & Asset Discipline
- Enforce nearest-neighbor rendering everywhere (`ctx.imageSmoothingEnabled = false`, CSS `image-rendering: pixelated`).
- Snap sprite draw coordinates to integer pixels (`Math.round` / `Math.floor`) to prevent sub-pixel shimmer and blurred edges.
- Inventory icons follow Alteria's crisp **16×16** pixel-art discipline in `src/game/pixelArt.ts`.
- If referencing PNG sprite sheets under `public/assets/aistudio/`, ALWAYS register the filename in `ACTIVE_AISTUDIO_SPRITES` inside `vite.config.ts` (or reference via `/assets/aistudio/<name>` scanned by `collectReferencedAiStudioSprites`) so production builds never prune it.

## 2. Alteria 2D Canvas Engine Modularity
Never re-bloat `src/game/engine.ts`—place specialized rendering in its dedicated module:
- `src/game/engineBackdrops.ts` — Sky, parallax, scenery theme backdrops (`sceneryThemeRenderers.ts`, `sceneryThemeRenderersPart2.ts`).
- `src/game/engineChunkCache.ts` — Offscreen dirty-chunk tile caching (avoid full-world tile redraws per frame).
- `src/game/engineDecor.ts` — Floating popups, player nameplates, portals, world decor.
- `src/game/engineOverlay.ts` — Crack overlays, selection reticles, reach indicators, HUD overlays on canvas.
- `src/game/enginePool.ts` — Pooled particles/popups to eliminate per-frame GC spikes.
- `src/game/tileAtlas.ts`, `cropArt.ts`, `farmableArt.ts`, `fishingArt.ts`, `generatorSprites.ts`, `catalogArt30.ts`, `modernStructuralArt30.ts`, `npcStandArt.ts` — Specialized procedural & sheet renderers.

## 3. Live Modular Character Avatars (Strict Parity Rule)
Alteria renders players identically across **in-world gameplay**, **Hub stage (`HubAvatarStage.tsx`)**, **Wardrobe (`WardrobeWornSetView.tsx`)**, **Profile (`ProfileDrawerModal.tsx`, `ProfileGearQuickView.tsx`)**, and **Mannequins (`MannequinModal.tsx`)**:
- Base modular body rigging, wing sheets, and animation frames live in `src/game/playerSpriteHD.ts`.
- Specialized aura/cape/armor art lives in `src/game/wearableKnightAuraArt.ts` and `src/game/wearableSciFiArmorArt.ts`.
- Worn Hand Tools / Rods, grip sockets, tip offsets, and swing/slash/spark VFX profiles live in `src/game/wearableHandItemArt.ts`.
- **Golden Rule:** Every wearable slot (`head`, `face`, `torso`, `back`, `aura`, `legs`, `shoes`, `hand`, `bait`) must render cleanly in BOTH live world motion and static/animated UI avatar previews, with graceful fallbacks if an external sprite sheet is still loading.

## 4. Game Feel, Audio & Haptics
- Keep `src/game/audio.ts` lightweight with Web Audio pooling, gentle pitch variance on repeated hits/steps, mobile gesture unlock, and clean muting when unfocused.
- Keep `src/game/haptics.ts` guarded for browsers lacking `navigator.vibrate` (e.g., iOS Safari) and tested via `src/game/haptics.test.ts`.

# Deep Skill 01: Product, Game Design, Economy & Catalog Architecture

> Covers Skills 1–4: Requirements Precision, Core Gameplay Systems, Virtual Economy & Balance, Content & Catalogue Architecture.

---

## 1. Requirements & Scope Precision
- Preserve **verbatim** every user-supplied item name, numeric ID, rarity, price, recipe ratio, ordering, and exclusion.
- Maintain a clear wall between **Confirmed Requirements**, **Labeled Assumptions**, and **Optional Ideas**.
- Never silently invent economy prices, drop percentages, mastery caps, or irreversible player consequences—ask one focused question when missing values are material.

## 2. Core Gameplay Loop & State Machine Discipline
- Every mechanic (fishing, rifts, farming/crops, metallurgy, trading, ByteMerge, vending/stands, locks) must define:
  - **Entry trigger** (smart-interact priority in `src/game/tileRegistry.ts`, hotbar equip, or HUD action)
  - **Explicit state machine** (idle -> active -> resolving -> reward/fail -> cooldown)
  - **Feedback triad** (visual cue/VFX + audio/haptic cue + clear UI state)
  - **Failure & interrupt paths** (player walks out of reach, inventory full, world lock revoked, socket disconnects).

## 3. Virtual Economy & Anti-Exploit Balance
Alteria runs multiple interconnected currencies and stores (**Gems**, **DigiBits**, **Pixobytes**, **World Locks / `unclaimedWl`**, **Fisher Points `Fp`**):
- Check **faucet vs. sink**: Can a craft/recycle/buy/sell cycle create net positive currency or infinite XP?
- Guard every shop, Global Exchange listing (`ExchangeModal.tsx` / `economyService.ts`), ATM/VaultBox (`storageService.ts`), and Bytomerge recipe against negative amounts, `0` quantities, overflow, and rounding exploits.
- Route tunable rates/caps through `src/game/config.ts` (`sanitizeGameConfig`) so live balance adjustments don't require invasive code edits.

## 4. Alteria Catalog Architecture (Zero-Bloat Modular Split)
Never dump everything back into `src/game/catalog.ts`:
- `src/game/catalogIds.ts` — Canonical IDs and base leaf types (zero circular imports).
- `src/game/catalog.ts` — Core item/tile definitions & re-exports.
- `src/game/catalogIndex.ts` — Fast lookups & indexing helpers.
- `src/game/catalogRecipes.ts` — Ore Crusher, Furnace, crafting recipes, and **retired ID migration maps**.
- `src/game/catalogStore.ts` — Gem Store packs, Achievements, Scenery (re-exported via `catalog.ts`).
- `src/game/tileRegistry.ts` — Interactive tile behaviors, smart-interact priority, context badges.
- `src/game/rules.ts` & `src/components/hud/inventoryCompartments.ts` — `isWardrobeItem`, `WARDROBE_EQUIP_CATEGORIES`, and `classifyBackpackSlotCategory`.

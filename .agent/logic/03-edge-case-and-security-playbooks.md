# Logic 03: Edge-Case, Multiplayer Race & Security Playbooks

> Applied automatically during `GAMEPLAY{`, `PLAN{`, `BUILD{`, `DEBUG{`, and `AUDIT{`.

---

## 1. Server-Authoritative Security Gate (Zero Client Trust)
Never trust client-supplied values for:
- **Item / Currency Quantities & Ownership:** Always verify inventory counts, gem/DigiBit/Pixobyte/WL balances, and item IDs on the server before deducting/crediting.
- **Spatial Reach, Position & Cooldowns:** Enforce tile reach distance, mining/fishing/rift cooldowns, and world-lock permissions (`shareLocks.ts`) server-side.
- **Recipes & Drop Tables:** Compute craft outputs, Ore Crusher/Furnace/Bytomerge results, crop yields, fishing rolls, and rift loot exclusively on the server.
- **Role & Admin Privileges:** Always verify Firebase/auth session + server-side admin role (`admins` collection / `auth.ts` / `adminService.ts`) before executing any admin mutation. Never rely on client UI hiding buttons.
- **Player-Authored Strings:** Sanitize/bound-check player names, world names, guestbook entries, signs, chat messages, and announcement fields against XSS, control chars, and length overflows.

---

## 2. Multiplayer Concurrency & Anti-Dupe Playbook
Explicitly verify every shared-state interaction against these race conditions:
1. **Simultaneous Block Break / Place:** Two players hit or place at `(x, y)` in the same tick -> server serializes state change, grants drop once, broadcasts authoritative tile delta.
2. **Shared Storage / VaultBox / Display Block Contention:** Two players withdraw the same stack simultaneously -> mutate atomically in server memory (`storageService.ts`), reject second request cleanly if stock depleted.
3. **Global Exchange & Player Trading:** Deduct seller item/currency *before* or atomically with listing/transfer; verify buyer balance atomically; handle offline claim vault (`unclaimedWl`) safely so disconnects mid-trade never dupe or vanish items.
4. **Dropped World Item Pickup:** First valid server-range pickup claims and removes drop atomically before broadcasting removal.
5. **Double-Click / Packet Replay:** Guard purchase, claim, redeem, craft, and rift-enter endpoints against rapid duplicate packets (idempotency / server cooldown / state lock).

---

## 3. Legacy Save & Hydration Playbook
Production worlds and player accounts exist across older schema versions:
- Always make new fields optional or defaulted on `PlayerAccount`, `PublicPlayerProfile`, `AdminPlayerProfile`, and `WorldState`.
- Always add explicit fallback hydration inside `hydrateAccountDefaults()` and `hydrateWorldDefaults()` (`server/worldStore.ts`).
- Handle retired/renamed item IDs via `src/game/catalogRecipes.ts` migration maps instead of throwing or wiping inventory slots.
- Never assume RLE world strings (`fgRle`, `bgRle`, `fluidTypeRle`, `fluidLevelRle`) include newly added layers—default missing fluid/metadata layers gracefully.

---

## 4. Mobile, Canvas & Browser Quirks Playbook
- **Pixel Crispness:** Always enforce `ctx.imageSmoothingEnabled = false` and integer-snapped coordinates; verify DPR scaling does not blur sprites or avatars.
- **Audio & Haptics:** Unlock Web Audio only after user gesture; guard `navigator.vibrate` (`haptics.ts`) for unsupported browsers (iOS Safari); silence/pause cleanly on tab blur.
- **Orientation & Safe Areas:** Verify both Portrait and Landscape views (`orientation.ts`); isolate virtual controls from HUD/hotbar/world-tap targets; never allow modal scroll areas to trap canvas drag state.
- **Live Session Safety:** Automated tests and server verification MUST NEVER kick active live players or pollute production Firestore/DB with test accounts or worlds (`purgeAllTestingAccountsAndWorlds()`).

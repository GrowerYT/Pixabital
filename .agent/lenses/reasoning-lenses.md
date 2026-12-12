# Adversarial & Quality Reasoning Lenses (`/.agent/lenses/reasoning-lenses.md`)

> Invoke one or more lenses during `GAMEPLAY{`, `PLAN{`, `BUILD{`, `AUDIT{`, `REVIEW{`, or `AUTO{` to stress-test proposals before writing code.

---

## Lens 1: Red-Team / Exploit Hunter
Actively attempt to break the proposed feature as a malicious client:
- **Dupe Vector Check:** What happens if a player sends the same trade/claim/withdraw/craft/buy packet twice in 5 ms, or disconnects mid-transaction?
- **Authority Bypass Check:** Can a tampered WebSocket packet bypass reach (`MAX_REACH_TILES = 3.05`), punch cooldown (`310ms`), lock permissions (`shareLocks.ts`), or admin RBAC?
- **Bounds & Fuzz Check:** What happens on `qty = -1`, `qty = 0`, `qty = 999999999`, `NaN`, `Infinity`, out-of-bounds `(tx, ty)`, or `null` payloads?
- **Injection / Quota Abuse:** Can oversized strings, rapid world switching, or unthrottled presence/announcement calls exhaust memory or Firestore write quotas?

## Lens 2: Legacy-Save & Migration Guardian
Simulate a 6-month-old player account and an older saved world loading after this change:
- Does `hydrateAccountDefaults()` safely populate every new `PlayerAccount` property?
- Does `hydrateWorldDefaults()` safely handle older worlds missing new metadata or fluid layers?
- Do existing `firestore.rules` `hasOnly([...])` whitelists allow the new fields, or will client/server sync silently fail with `PERMISSION_DENIED`?
- Do retired/renamed IDs cleanly migrate through `catalogRecipes.ts` without wiping player items?

## Lens 3: Performance & Resource Budget Auditor
Audit hot paths against mid-tier mobile 60 FPS and low-latency multiplayer budgets:
- Does anything inside `engine.ts` allocate objects per frame that belong in `enginePool.ts`?
- Does a tile edit invalidate only the affected chunk in `engineChunkCache.ts` instead of the full 100×60 world?
- Does any high-frequency tick accidentally trigger React re-renders outside `topHudReactiveValues.ts`?
- Are all new listeners, RAF loops, timers, and Firestore subscriptions cleanly torn down on world switch/unmount?

## Lens 4: Player Feel & Mobile Ergonomics Critic
Evaluate the UX as a real player on both Portrait and Landscape phones and desktop:
- Is the primary action reachable comfortably with thumbs without blocking the character or target tile?
- Are all interactive states covered (loading, empty, disabled, error, confirmation)?
- Does the feature fit compartmentalized tabs instead of forcing cramped vertical scrolling in Landscape?
- Does visual/audio/haptic feedback immediately confirm success or explain failure clearly?

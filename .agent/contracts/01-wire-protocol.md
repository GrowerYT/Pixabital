# Contract 01: Wire Protocol & REST API (`/.agent/contracts/01-wire-protocol.md`)

> `Last-Verified: 2026-12-04` | **Sources:** `src/game/network.ts`, `server.ts`

---

## 1. Transport & Session Lifecycle (`server.ts`)
- **Port:** `PORT = Number(process.env.PORT || 3000)` (Express + `ws` WebSocketServer + Vite dev middleware).
- **Session Timeouts:**
  - `DEAD_SOCKET_TIMEOUT_MS = 18_000` (18s)
  - `BACKGROUND_GRACE_MS = 20_000` (20s)
  - `AFK_WARN_MS = 300_000` (5m)
  - `AFK_KICK_MS = 600_000` (10m)
- **API Caching:** All `/api/*` responses force `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`.

---

## 2. REST Endpoints (`server.ts`)
| Method & Path | Purpose | Auth / Notes |
|---|---|---|
| `GET /api/health` | Health & build bundle check | Public (`ok`, `mode`, `bundle`, `worlds`) |
| `GET /api/worlds` | Active/listed world summaries | Public |
| `GET /api/config` | Current `gameConfig` | Public |
| `GET /api/exchange` | Global Exchange snapshot | Public |
| `GET /api/announcements` | Announcements (admin sees drafts) | Optional Bearer token |
| `GET /api/leaderboard/fishing` | Fishing leaderboard (`limit` clamped `1..200`) | Public |
| `POST /api/auth/register` | Register local account | Returns token, `AuthUserProfile`, `gameConfig`, `announcements` |
| `POST /api/auth/login` | Login local account | Returns token & profile |
| `GET /api/auth/me` | Restore authenticated session | Bearer token |
| `POST /api/auth/firebase` | Exchange/verify Firebase ID token | Firebase Admin verification |
| `POST /api/auth/logout` | Invalidate session | Bearer token |
| `POST /api/session/disconnect` | Clean disconnect beacon | Session token |
| `GET /api/users` | List SQL users | `requireAuth` middleware |
| `GET /api/admin/player-profile` | Fetch single `AdminPlayerProfile` | Admin role check *(see Open Item `O-001` re: missing-token edge case)* |
| `GET /api/admin/users` | List all `AdminPlayerProfile` records | Admin role check *(see Open Item `O-001`)* |
| `POST /api/announcements` | Create/update/delete announcements | Admin |
| `POST /api/announcements/sync-backup` | Backup announcement sync | Admin |

---

## 3. WebSocket Client -> Server (`ClientMessagePayload` in `src/game/network.ts`)
Core verified event categories (inspect `src/game/network.ts:402-670` for exact fields before changing):
- **Session & Navigation:** `hello`, `ping`, `join_world`, `create_world`, `leave_world`, `use_entrance_portal`, `use_door`, `exit_mine_shaft`, `nexus_teleport`, `list_worlds`, `toggle_favorite_world`
- **World & Tiles:** `punch_tile`, `place_tile`, `plow_tile`, `pickup_drop`, `configure_sign`, `apply_shifter_orb`
- **Progression, Gear & Economy:** `equip_wearable`, `use_consumable`, `splice_seeds`, `buy_gem_store`, `claim_achievement`, `upgrade_inventory_slots`
- **Machines, Fishing & Rifts:** `cast_fishing`, `fishing_hook`, `reel_fishing`, `upgrade_fishing_rod`, `upgrade_matteragen`, `claim_matteragen`, `toggle_generator_active`, `rift_action` (`buy_permit` | `buy_key` | `enter_rift`, tier `1..5`), `unlock_worldcore_furnace`, `unlock_worldcore_vaultbox`, `place_worldcore_fish_archive`
- **Social & Admin:** `chat`, `chat_typing`, `inspect_player`, `update_game_config`, `admin_list_entities` (plus full storage/trade/admin action opcodes in `network.ts`).

---

## 4. WebSocket Server -> Client (`ServerMessage` in `src/game/network.ts`)
Core verified broadcasts/responses (inspect `src/game/network.ts:671+` for full union):
- **Auth & Config:** `auth_error`, `config_updated`
- **World & Presence:** `world_error`, `player_joined`, `player_left`, `player_moved`, `fluid_delta`, `drop_spawned`, `drop_removed`, `world_xp_updated`, `world_scenery_updated`, `player_teleported`, `worlds_list`, `mine_shaft_expired`
- **Social & Economy:** `player_profile`, `chat_message`, `player_typing`, `exchange_updated`

import assert from 'node:assert/strict';
import test from 'node:test';
import { LocalVirtualServer } from './localVirtualServer.ts';
import { MemoryOfflineKvStore } from './indexedDbStore.ts';
import type { ServerMessage } from '../network.ts';
import { ITEM_IDS } from '../catalog.ts';
import { TILE_SIZE } from '../constants.ts';
import {
  ATM_POWER_MILLI_UNITS,
  HOMEWORLD_LOOTBOX_X,
  HOMEWORLD_LOOTBOX_Y,
  HOMEWORLD_SURFACE_Y,
  HOMEWORLD_SYSTEM_STRIP_WIDTH,
} from '../homeworld.ts';

function createTestServer() {
  const kv = new MemoryOfflineKvStore();
  const server = new LocalVirtualServer(kv);
  const messages: ServerMessage[] = [];
  const channel = server.connectSocket((msg) => {
    messages.push(msg);
  });

  const clearMessages = () => {
    messages.length = 0;
  };

  const findLast = <T extends ServerMessage['type']>(
    type: T
  ): Extract<ServerMessage, { type: T }> | undefined => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].type === type) {
        return messages[i] as Extract<ServerMessage, { type: T }>;
      }
    }
    return undefined;
  };

  return { kv, server, channel, messages, clearMessages, findLast };
}

test('Offline Local Host: register (first user admin), login, /api/auth/me, and NEXUS join', async () => {
  const { server, channel, findLast } = createTestServer();

  const regRes = await server.handleApiRequest('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'pilot@local.alteria',
      username: 'LocalPilot',
      password: 'password123',
    }),
  });
  assert.equal(regRes.status, 200);
  const regJson = (await regRes.json()) as {
    ok: boolean;
    token: string;
    user: { role: string; playerName: string };
    gameConfig?: { datasets?: unknown };
  };
  assert.equal(regJson.ok, true);
  assert.equal(regJson.user.role, 'admin', 'First local account must receive admin role');
  assert.equal(regJson.user.playerName, 'LocalPilot');
  assert.ok(regJson.gameConfig?.datasets, 'Register must include hydrated gameConfig');

  const meRes = await server.handleApiRequest('/api/auth/me', {
    headers: { Authorization: `Bearer ${regJson.token}` },
  });
  assert.equal(meRes.status, 200);
  const meJson = (await meRes.json()) as {
    ok: boolean;
    user: { playerName: string };
    gameConfig?: { datasets?: unknown };
  };
  assert.equal(meJson.ok, true);
  assert.equal(meJson.user.playerName, 'LocalPilot');
  assert.ok(meJson.gameConfig?.datasets, '/api/auth/me must include hydrated gameConfig');

  await server.handleClientMessage({ type: 'hello', token: regJson.token });
  const welcome = findLast('welcome');
  assert.ok(welcome, 'Expected welcome message on local channel');
  assert.equal(welcome.role, 'admin');

  await server.handleClientMessage({ type: 'join_world', worldName: 'NEXUS' });
  const joined = findLast('world_joined');
  assert.ok(joined, 'Expected world_joined for NEXUS');
  assert.equal(joined.world.name, 'NEXUS');

  channel.close();
});

test('Offline Local Host: Homeworld v2 Sanctuary, West-Anchored expansion, Reservoir, ATM 1.25U, Matteragen relocate & break reset', async () => {
  const { server, channel, clearMessages, findLast } = createTestServer();
  try {

  const regRes = await server.handleApiRequest('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'builder@local.alteria',
      username: 'HomeBuilder',
      password: 'password123',
    }),
  });
  const regJson = (await regRes.json()) as { token: string };
  await server.handleClientMessage({ type: 'hello', token: regJson.token });

  // Conjure Homeworld v2
  clearMessages();
  await server.handleClientMessage({ type: 'create_world', worldName: 'LOCALHOME' });
  const joined = findLast('world_joined');
  assert.ok(joined, 'Should auto-join newly conjured Homeworld');
  assert.equal(joined.world.name, 'LOCALHOME');
  assert.equal(joined.world.width, 31, 'T1 West-Anchored Homeworld width must be 31 (10 system + 21 build)');
  assert.equal(joined.world.height, 26, 'T1 West-Anchored Homeworld height must be 26');
  assert.ok(joined.world.reservoir, 'Homeworld v2 must include Water Reservoir');

  // Grant local admin currency & providers for testing upgrades + machines
  await server.handleClientMessage({
    type: 'admin_action',
    action: 'modify_player_values',
    valueMode: 'set',
    gems: 500000,
    alterbits: 500000,
    pixobytes: 500000,
  });
  await server.handleClientMessage({
    type: 'admin_action',
    action: 'grant_item',
    itemId: ITEM_IDS.ATM_MACHINE,
    qty: 2,
  });
  await server.handleClientMessage({
    type: 'admin_action',
    action: 'grant_item',
    itemId: ITEM_IDS.MATTERAGEN_BOTANICAL,
    qty: 2,
  });

  // 1. Open Starter Supply Lootbox by punching it
  await server.handleClientMessage({
    type: 'move',
    x: HOMEWORLD_LOOTBOX_X * TILE_SIZE,
    y: HOMEWORLD_LOOTBOX_Y * TILE_SIZE,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    punching: false,
  });
  clearMessages();
  await server.handleClientMessage({
    type: 'punch_tile',
    tx: HOMEWORLD_LOOTBOX_X,
    ty: HOMEWORLD_LOOTBOX_Y,
  });
  const lootProfile = findLast('profile_updated');
  assert.ok(lootProfile, 'Opening Starter Supply Lootbox should emit profile_updated');
  assert.equal(lootProfile.hasClaimedStarterLootbox, true);

  // 2. West-Anchored World Size T1 -> T2 expansion
  clearMessages();
  await server.handleClientMessage({ type: 'homeworld_upgrade', track: 'world_size' });
  const resized = findLast('world_resized');
  assert.ok(resized, 'World Size upgrade should emit world_resized');
  assert.equal(resized.world.width, 32, 'T2 width should expand eastward from 31 to 32');
  assert.equal(resized.world.height, 28, 'T2 height should expand downward from 26 to 28');
  assert.equal(resized.world.sizeTier, 2);

  // 3. Fertility, Power, and Water Reservoir upgrades
  clearMessages();
  await server.handleClientMessage({ type: 'homeworld_upgrade', track: 'fertility' });
  await server.handleClientMessage({ type: 'homeworld_upgrade', track: 'power_capacity' });
  await server.handleClientMessage({ type: 'reservoir_upgrade', subtrack: 'capacity' });
  await server.handleClientMessage({ type: 'reservoir_upgrade', subtrack: 'replenish' });
  const hwSync = findLast('homeworld_state_updated');
  assert.ok(hwSync, 'Upgrades should emit homeworld_state_updated');
  assert.equal(hwSync.fertilityLevel, 2);
  assert.equal(hwSync.powerCapacityLevel, 2);
  assert.equal(hwSync.reservoir.capacityLevel, 2);
  assert.equal(hwSync.reservoir.replenishLevel, 2);

  // Move player to building area (x = 12..16, y = 9)
  const buildTy = HOMEWORLD_SURFACE_Y - 1;
  const atmTx = HOMEWORLD_SYSTEM_STRIP_WIDTH + 2;
  await server.handleClientMessage({
    type: 'move',
    x: (atmTx + 1) * TILE_SIZE,
    y: buildTy * TILE_SIZE,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    punching: false,
  });

  // 4. Place ATM Machine in build area and activate (verifies 1.25 U = 125 mU power draw)
  await server.handleClientMessage({
    type: 'place_tile',
    tx: atmTx,
    ty: buildTy,
    itemId: ITEM_IDS.ATM_MACHINE,
  });
  clearMessages();
  await server.handleClientMessage({
    type: 'toggle_generator_active',
    kind: 'atm',
    tx: atmTx,
    ty: buildTy,
    active: true,
  });
  const atmTile = findLast('tile_updated');
  assert.ok(atmTile?.atmMachine, 'Activating ATM should emit tile_updated with atmMachine');
  assert.equal(atmTile.atmMachine.active, true);
  assert.equal(atmTile.atmMachine.reservedPowerMilliUnits, ATM_POWER_MILLI_UNITS);

  // 5. Earn Homeworld World XP & Core Tokens (need 3+3+4 = 10 Core Tokens for all 3 Matteragen Lv.1->2 tracks)
  for (let row = 0; row < 10; row++) {
    const breakTy = HOMEWORLD_SURFACE_Y + row;
    for (let dx = 8; dx <= 20; dx++) {
      const breakTx = HOMEWORLD_SYSTEM_STRIP_WIDTH + dx;
      for (let step = 0; step < 2; step++) {
        await server.handleClientMessage({
          type: 'punch_tile',
          tx: breakTx,
          ty: breakTy,
          adminEdit: true,
        });
      }
    }
    const latestHw = findLast('homeworld_state_updated');
    if ((latestHw?.coreTokens ?? 0) >= 12) break;
  }

  // Place Matteragen Engine, upgrade all 3 tracks, relocate preserving ID & levels, then break (reset)
  const mgTx = HOMEWORLD_SYSTEM_STRIP_WIDTH + 4;
  await server.handleClientMessage({
    type: 'move',
    x: (mgTx - 1) * TILE_SIZE,
    y: buildTy * TILE_SIZE,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    punching: false,
  });
  await server.handleClientMessage({
    type: 'place_tile',
    tx: mgTx,
    ty: buildTy,
    itemId: ITEM_IDS.MATTERAGEN_BOTANICAL,
  });
  await server.handleClientMessage({
    type: 'upgrade_matteragen_track',
    tx: mgTx,
    ty: buildTy,
    track: 'yield',
  });
  await server.handleClientMessage({
    type: 'upgrade_matteragen_track',
    tx: mgTx,
    ty: buildTy,
    track: 'cycle',
  });
  clearMessages();
  await server.handleClientMessage({
    type: 'upgrade_matteragen_track',
    tx: mgTx,
    ty: buildTy,
    track: 'energetic',
  });
  const upgradedTile = findLast('tile_updated');
  const upgradedRec = upgradedTile?.matteragenEngine;
  assert.ok(upgradedRec, 'Matteragen record must exist');
  const originalInstanceId = upgradedRec.instanceId;
  assert.equal(upgradedRec.resourcefulYieldLevel, 2);
  assert.equal(upgradedRec.cycleEfficiencyLevel, 2);
  assert.equal(upgradedRec.energeticEfficiencyLevel, 2);

  // Relocate Matteragen atomically
  const newMgTx = HOMEWORLD_SYSTEM_STRIP_WIDTH + 6;
  await server.handleClientMessage({
    type: 'move',
    x: (newMgTx - 1) * TILE_SIZE,
    y: buildTy * TILE_SIZE,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    punching: false,
  });
  clearMessages();
  await server.handleClientMessage({
    type: 'relocate_matteragen',
    tx: mgTx,
    ty: buildTy,
    targetTx: newMgTx,
    targetTy: buildTy,
  });
  const relocatedTile = findLast('tile_updated');
  const movedRec = relocatedTile?.matteragenEngine;
  assert.ok(movedRec, 'Relocated Matteragen must exist at destination');
  assert.equal(movedRec.x, newMgTx);
  assert.equal(movedRec.instanceId, originalInstanceId, 'Relocation must preserve instanceId');
  assert.equal(movedRec.resourcefulYieldLevel, 2);
  assert.equal(movedRec.cycleEfficiencyLevel, 2);
  assert.equal(movedRec.energeticEfficiencyLevel, 2);

  // Break Matteragen (Decision 3: resets to default, discards instanceId & all 3 upgrade tracks)
  clearMessages();
  for (let i = 0; i < 12; i++) {
    await server.handleClientMessage({
      type: 'punch_tile',
      tx: newMgTx,
      ty: buildTy,
    });
  }
  const brokenTile = findLast('tile_updated');
  assert.equal(
    brokenTile?.matteragenEngine ?? null,
    null,
    'Broken Matteragen record must be discarded'
  );

  // Re-place Matteragen and verify it starts fresh at Level 1 with a new instanceId
  clearMessages();
  await server.handleClientMessage({
    type: 'place_tile',
    tx: newMgTx,
    ty: buildTy,
    itemId: ITEM_IDS.MATTERAGEN_BOTANICAL,
  });
  const replacedTile = findLast('tile_updated');
  const freshRec = replacedTile?.matteragenEngine;
  assert.ok(freshRec, 'Re-placed Matteragen must exist');
  assert.notEqual(freshRec.instanceId, originalInstanceId, 'Re-placed Matteragen must get a new instanceId');
  assert.equal(freshRec.resourcefulYieldLevel ?? 1, 1);
  assert.equal(freshRec.cycleEfficiencyLevel ?? 1, 1);
  assert.equal(freshRec.energeticEfficiencyLevel ?? 1, 1);
  } finally {
    channel.close();
  }
});

test('Offline Local Host: Export & Import JSON backup round-trip into clean storage', async () => {
  const first = createTestServer();
  const regRes = await first.server.handleApiRequest('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'backup@local.alteria',
      username: 'BackupHero',
      password: 'password123',
    }),
  });
  const regJson = (await regRes.json()) as { token: string };
  await first.server.handleClientMessage({ type: 'hello', token: regJson.token });
  await first.server.handleClientMessage({ type: 'create_world', worldName: 'SAVEDHOME' });
  first.channel.close();

  const exportedJson = await first.server.exportBackupJson();
  assert.ok(exportedJson.includes('alteria-offline-backup-v1'));
  assert.ok(exportedJson.includes('SAVEDHOME'));

  // Import into a brand-new server with an empty MemoryOfflineKvStore
  const second = createTestServer();
  const importRes = await second.server.importBackupJson(exportedJson);
  assert.equal(importRes.ok, true);
  assert.equal(importRes.accountCount, 1);
  assert.ok((importRes.worldCount ?? 0) >= 2, 'Should contain NEXUS and SAVEDHOME');

  // Login using the imported profile and verify SAVEDHOME exists
  const loginRes = await second.server.handleApiRequest('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'BackupHero', password: 'password123' }),
  });
  assert.equal(loginRes.status, 200);
  const loginJson = (await loginRes.json()) as {
    ok: boolean;
    token: string;
    user: { ownedWorldName: string };
  };
  assert.equal(loginJson.ok, true);
  assert.equal(loginJson.user.ownedWorldName, 'SAVEDHOME');

  await second.server.handleClientMessage({ type: 'hello', token: loginJson.token });
  await second.server.handleClientMessage({ type: 'join_world', worldName: 'SAVEDHOME' });
  const joined = second.findLast('world_joined');
  assert.ok(joined);
  assert.equal(joined.world.name, 'SAVEDHOME');
  second.channel.close();
});

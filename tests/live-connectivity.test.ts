import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { AuthoritativeWorldStore } from '../server/worldStore.ts';
import { ITEM_IDS } from '../src/game/catalog.ts';
import { tileIndexIn } from '../src/game/rules.ts';

const DATA_DIR =
  process.env.VITEST || process.env.NODE_TEST_CONTEXT || process.env.NODE_ENV === 'test'
    ? path.join(os.tmpdir(), 'blockgrove-vitest-data')
    : path.resolve(process.cwd(), 'data');
const PLAYERS_DIR = path.join(DATA_DIR, 'players');
const WORLDS_DIR = path.join(DATA_DIR, 'worlds');

test('leaveWorld and persistPlayerAndWorldState save all player progress and dirty world edits without wiping', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const worldName = `TESTLC${suffix}`;
  const email = `liveconn_${suffix.toLowerCase()}@alteria.test`;
  const username = `LC${suffix}`;

  const reg = store.registerAccount({ email, username, password: 'StrongPass123!' });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const account = reg.account;

  try {
    const joined = store.joinWorld(account, worldName);
    assert.equal(joined.ok, true);
    if (!joined.ok) return;

    const live = joined.world;
    assert.equal(live.players.has(account.id), true);

    // Mutate live player progression and world tiles right before a simulated disconnect
    account.gems += 425;
    account.xp += 180;
    account.inventory.push({ itemId: ITEM_IDS.GP_WOOD_BLOCK, qty: 17 });
    const editTx = 12;
    const editTy = 20;
    const editIdx = tileIndexIn(live.state, editTx, editTy);
    live.state.fg[editIdx] = ITEM_IDS.GP_WOOD_BLOCK;
    live.state.revision += 1;
    live.dirty = true;

    // Simulate an active fishing cast that must be canceled cleanly on disconnect
    const now = Date.now();
    live.activeCasts.set(account.id, {
      worldName,
      playerId: account.id,
      playerName: account.name,
      rodItemId: ITEM_IDS.TOY_OF_A_ROD,
      rodInstanceId: 'rod_test',
      rodUpgradeLevel: 1,
      baitItemId: ITEM_IDS.BAIT_D1_EARTHWORM,
      pullingStrength: 10,
      bobberTx: 14,
      bobberTy: 24,
      fluidType: 1,
      depthTier: 'shallow',
      depthLevel: 1,
      waterColumnDepth: 2,
      effectiveDepth: 1,
      modifiers: {
        target_zone_width: 0.22,
        reticle_speed_multiplier: 1,
        fish_resistance_damping: 1,
        progress_fill_rate: 1,
        fish_move_speed: 1,
        fish_run_probability: 1,
        strike_window_duration: 2.2,
        bite_wait_rate: 1,
        small_bite_sensitivity: 0.5,
        prevent_lure_stolen: false,
      },
      waitDurationSec: 5,
      bitePayload: {
        kind: 'fish',
        itemId: ITEM_IDS.FISH_BLUEGILL,
        name: 'Bluegill Sunfish',
        depth: 1,
        weightGrams: 320,
        sizeTier: 'medium',
        difficulty: 0.6,
        fishRunBias: 0.5,
        gemValue: 10,
      },
      startedAt: now,
      biteAt: now + 5000,
      expiresAt: now + 15000,
      biting: false,
      hooked: false,
      pullProgress: 0,
      fightStartedAt: now,
      lastFightUpdateAt: now,
      lineTension: 0.2,
      bobberOffset: 0,
    });

    const leaveRes = store.leaveWorld(worldName, account.id, true);
    assert.equal(leaveRes.removed, true);
    assert.equal(leaveRes.hadActiveCast, true);
    assert.equal(leaveRes.remainingCount, 0);
    assert.equal(live.players.has(account.id), false);
    assert.equal(live.activeCasts.has(account.id), false);
    assert.equal(live.dirty, false, 'Dirty world must be saved on leave/disconnect');

    // Verify player progress and world edits were persisted to disk intact (never wiped)
    const savedPlayerPath = path.join(PLAYERS_DIR, `${account.id.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);
    const savedWorldPath = path.join(WORLDS_DIR, `${worldName}.json`);
    assert.equal(fs.existsSync(savedPlayerPath), true);
    assert.equal(fs.existsSync(savedWorldPath), true);

    const diskPlayer = JSON.parse(fs.readFileSync(savedPlayerPath, 'utf8'));
    assert.equal(diskPlayer.gems, account.gems);
    assert.equal(diskPlayer.xp, account.xp);
    const woodSlot = diskPlayer.inventory.find((s: { itemId: number }) => s.itemId === ITEM_IDS.GP_WOOD_BLOCK);
    assert.ok(woodSlot && woodSlot.qty >= 17, 'Inventory additions must be saved on disconnect');

    const diskWorld = JSON.parse(fs.readFileSync(savedWorldPath, 'utf8'));
    assert.equal(diskWorld.fg[editIdx], ITEM_IDS.GP_WOOD_BLOCK, 'Dirty world tile edits must be saved on disconnect');

    // System chat notice helper works and caps cleanly
    const sysMsg = store.pushSystemChat(live, `${account.name} left, 0 others here.`);
    assert.equal(sysMsg.system, true);
    assert.equal(sysMsg.senderId, 'system');
    assert.equal(live.chatHistory.at(-1)?.id, sysMsg.id);
  } finally {
    // Clean up ephemeral test artifacts
    const savedPlayerPath = path.join(PLAYERS_DIR, `${account.id.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);
    const savedWorldPath = path.join(WORLDS_DIR, `${worldName}.json`);
    try {
      if (fs.existsSync(savedPlayerPath)) fs.unlinkSync(savedPlayerPath);
    } catch {}
    try {
      if (fs.existsSync(savedWorldPath)) fs.unlinkSync(savedWorldPath);
    } catch {}
  }
});

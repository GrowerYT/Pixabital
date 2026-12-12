import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createPixaByteServer } from '../server.ts';
import { APP_NAME, APP_VERSION, formatAppVersion } from '../src/game/version.ts';
import { generateWorld, NEXUS_LAYOUT_VERSION } from '../src/game/worldGen.ts';
import { ITEM_IDS } from '../src/game/catalog.ts';

test('PixaByte Realms branding constants and NEXUS Direction B horizontal deck layout', () => {
  assert.equal(APP_NAME, 'PixaByte Realms');
  assert.equal(APP_VERSION, 'v0.0.1');
  assert.equal(formatAppVersion('b'), 'v0.0.1b');
  assert.equal(NEXUS_LAYOUT_VERSION, 10);

  const nexus = generateWorld('NEXUS');
  assert.equal(nexus.name, 'NEXUS');
  // 37-tile promenade floor at y = 30 (x = 32..68)
  for (let x = 32; x <= 68; x++) {
    assert.notEqual(nexus.fg[30 * nexus.width + x], ITEM_IDS.AIR, `expected solid deck at (${x}, 30)`);
  }
  assert.equal(nexus.fg[30 * nexus.width + 31], ITEM_IDS.AIR, 'left edge drops to clear horizon');
  assert.equal(nexus.fg[30 * nexus.width + 69], ITEM_IDS.AIR, 'right edge drops to clear horizon');

  // Arrival gate + stations on y = 29, zero upper loft at y = 24
  assert.equal(nexus.fg[29 * nexus.width + 50], ITEM_IDS.ENTRANCE_PORTAL);
  assert.equal(nexus.bg[29 * nexus.width + 52], ITEM_IDS.SCIFI_AIRLOCK_DOOR);
  assert.equal(nexus.bg[29 * nexus.width + 44], ITEM_IDS.PIXOBYTE_DIGICHANGE);
  assert.equal(nexus.fg[29 * nexus.width + 64], ITEM_IDS.RIFT_TERMINAL_NPC);
  assert.equal(nexus.fg[24 * nexus.width + 50], ITEM_IDS.AIR, 'zero upper loft deck');
});

test('Isolated Private Server hosting, join resolution, granular permissions, and strict RBAC', async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pixabyte-hosted-test-'));
  const ctx = await createPixaByteServer({
    disableVite: true,
    rootDataDir: tempRoot,
  });

  await new Promise<void>((resolve) => {
    ctx.server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = ctx.server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Provision an invite-only private hosted server
    const createRes = await fetch(`${baseUrl}/api/servers/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serverName: 'Orbital Guild Test',
        accessMode: 'invite',
        maxPlayers: 12,
        motd: 'Isolated QA Realm',
        ownerUsername: 'HostAlpha',
        ownerPassword: 'password123',
      }),
    });
    assert.equal(createRes.status, 200);
    const created = (await createRes.json()) as any;
    assert.equal(created.ok, true);
    assert.equal(created.user.role, 'admin');
    assert.equal(created.serverInfo.isOwner, true);
    assert.equal(created.serverInfo.serverType, 'private_hosted');
    assert.match(created.serverInfo.inviteCode, /^PXR-[A-Z0-9]+$/);
    const serverId: string = created.serverInfo.serverId;
    const ownerToken: string = created.token;
    const firstInviteCode: string = created.serverInfo.inviteCode;

    // Verify isolated server folder exists cleanly under tempRoot/hosted-servers/<serverId>
    assert.equal(
      fs.existsSync(path.join(tempRoot, 'hosted-servers', serverId, 'accounts.json')),
      true
    );

    // 2. Public directory excludes invite-only servers & never leaks secrets
    const pubEmptyRes = await fetch(`${baseUrl}/api/servers/public`);
    assert.equal(pubEmptyRes.status, 200);
    const pubEmpty = (await pubEmptyRes.json()) as any;
    assert.equal(
      pubEmpty.servers.some((s: any) => s.serverId === serverId),
      false,
      'invite-only servers must be omitted from /api/servers/public'
    );

    // 3. Resolve via ?join=PXR-XXXX link
    const resolveRes = await fetch(`${baseUrl}/api/servers/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: `https://example.com/?join=${firstInviteCode}` }),
    });
    assert.equal(resolveRes.status, 200);
    const resolved = (await resolveRes.json()) as any;
    assert.equal(resolved.ok, true);
    assert.equal(resolved.server.serverId, serverId);

    // 4. Register Official reserved name "GameDev" inside the private server -> MUST stay 'player' (zero privilege bleed!)
    const joinPlayerRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Server-Id': serverId,
      },
      body: JSON.stringify({
        username: 'GameDev',
        password: 'password123',
        inviteCode: firstInviteCode,
      }),
    });
    assert.equal(joinPlayerRes.status, 200);
    const joinedPlayer = (await joinPlayerRes.json()) as any;
    assert.equal(joinedPlayer.ok, true);
    assert.equal(joinedPlayer.user.role, 'player', 'Official admin username must NOT receive auto-admin on private servers');
    assert.equal(joinedPlayer.serverInfo.inviteCode, undefined, 'Non-admins must NOT see inviteCode');
    const guestId: string = joinedPlayer.user.playerId;
    const guestToken: string = joinedPlayer.token;

    // 5. Strict RBAC: Player receives 403 on /api/server/stats & /api/admin/users
    const statsPlayerRes = await fetch(`${baseUrl}/api/server/stats`, {
      headers: {
        Authorization: `Bearer ${guestToken}`,
        'X-Server-Id': serverId,
      },
    });
    assert.equal(statsPlayerRes.status, 403);

    const adminUsersPlayerRes = await fetch(`${baseUrl}/api/admin/users`, {
      headers: {
        Authorization: `Bearer ${guestToken}`,
        'X-Server-Id': serverId,
      },
    });
    assert.equal(adminUsersPlayerRes.status, 403);

    // 6. Owner fetches full stats & promotes guest with split permissions (announcements=true, worldBuilder=false)
    const statsOwnerRes = await fetch(`${baseUrl}/api/server/stats`, {
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'X-Server-Id': serverId,
      },
    });
    assert.equal(statsOwnerRes.status, 200);
    const statsOwner = (await statsOwnerRes.json()) as any;
    assert.equal(statsOwner.stats.inviteCode, firstInviteCode);
    assert.equal(statsOwner.stats.members.length, 2);

    const promoteRes = await fetch(`${baseUrl}/api/servers/manage/member`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
        'X-Server-Id': serverId,
      },
      body: JSON.stringify({
        action: 'update_permissions',
        targetAccountId: guestId,
        role: 'admin',
        permissions: {
          moderation: true,
          announcements: true,
          worldBuilder: false,
          economyConfig: false,
          serverSettings: false,
        },
      }),
    });
    assert.equal(promoteRes.status, 200);

    const runtime = ctx.runtimes.get(serverId)!;
    const updatedGuestAcc = runtime.store.getAccountByToken(guestToken)!;
    assert.equal(updatedGuestAcc.role, 'admin');
    assert.equal(runtime.hasPermission(updatedGuestAcc, 'announcements'), true);
    assert.equal(runtime.hasPermission(updatedGuestAcc, 'worldBuilder'), false);
    assert.equal(runtime.hasPermission(updatedGuestAcc, 'serverSettings'), false);

    // Delegated admin WITHOUT serverSettings cannot modify owner or rotate settings
    const illegalSettingsRes = await fetch(`${baseUrl}/api/servers/manage/settings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${guestToken}`,
        'X-Server-Id': serverId,
      },
      body: JSON.stringify({ serverName: 'Hijacked' }),
    });
    assert.equal(illegalSettingsRes.status, 403);

    // 7. Owner switches server to password mode & rotates invite code
    const updateSettingsRes = await fetch(`${baseUrl}/api/servers/manage/settings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
        'X-Server-Id': serverId,
      },
      body: JSON.stringify({
        serverName: 'Orbital Public Hub',
        accessMode: 'password',
        roomPassword: 'secretroom',
        rotateInviteCode: true,
      }),
    });
    assert.equal(updateSettingsRes.status, 200);
    const updatedSettings = (await updateSettingsRes.json()) as any;
    const rotatedCode: string = updatedSettings.serverInfo.inviteCode;
    assert.notEqual(rotatedCode, firstInviteCode);

    // Old invite code no longer resolves; password server now appears in /api/servers/public
    const oldResolve = await fetch(`${baseUrl}/api/servers/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: firstInviteCode }),
    });
    assert.equal(oldResolve.status, 404);

    const pubListedRes = await fetch(`${baseUrl}/api/servers/public`);
    const pubListed = (await pubListedRes.json()) as any;
    assert.equal(
      pubListed.servers.some((s: any) => s.serverId === serverId && s.accessMode === 'password'),
      true
    );

    // 8. Owner bans guest -> blocks future login with 403
    const banRes = await fetch(`${baseUrl}/api/servers/manage/member`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
        'X-Server-Id': serverId,
      },
      body: JSON.stringify({ action: 'ban', targetAccountId: guestId }),
    });
    assert.equal(banRes.status, 200);

    const bannedLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Server-Id': serverId,
      },
      body: JSON.stringify({
        identifier: 'GameDev',
        password: 'password123',
        roomPassword: 'secretroom',
      }),
    });
    assert.equal(bannedLoginRes.status, 403);
  } finally {
    await ctx.close();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

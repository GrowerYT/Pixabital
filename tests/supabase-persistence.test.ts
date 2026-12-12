import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createPixaByteServer } from '../server.ts';
import { AuthoritativeWorldStore } from '../server/worldStore.ts';
import {
  isSupabasePostgresConfigured,
  isValidPostgresConnectionString,
} from '../src/db/index.ts';
import { isSupabaseAdminConfigured } from '../src/lib/supabaseAdmin.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Supabase Postgres connection validation and local fallback defaults', () => {
  assert.equal(isValidPostgresConnectionString(''), false);
  assert.equal(isValidPostgresConnectionString('http://localhost:5432'), false);
  assert.equal(
    isValidPostgresConnectionString('postgresql://postgres:secret@db.example.supabase.co:5432/postgres'),
    true
  );
  assert.equal(
    isValidPostgresConnectionString('postgres://postgres.proj:secret@aws-0-eu-west-2.pooler.supabase.com:6543/postgres'),
    true
  );
  assert.equal(isSupabasePostgresConfigured(), false);
  assert.equal(isSupabaseAdminConfigured(), false);
});

test('loginOrCreateSupabaseAccount links existing verified email without overwriting scrypt password and isolates new users', () => {
  const dir = makeTempDir('pxr-sb-auth-');
  try {
    const store = new AuthoritativeWorldStore({
      serverId: 'official',
      dataDir: dir,
      enableDatabaseSync: false,
      seedDefaultAccounts: true,
    });

    const gamedevBefore = store
      .getCredentialRecords()
      .find((c) => c.usernameLower === 'gamedev');
    assert.ok(gamedevBefore, 'Seeded GameDev credential must exist');
    const originalHash = gamedevBefore.passwordHash;

    // 1. Existing verified admin email links cleanly without resetting passwordHash
    const linked = store.loginOrCreateSupabaseAccount({
      uid: 'supabase-uid-gamedev-123',
      email: 'puncisters@gmail.com',
      displayName: 'GameDev',
      emailVerified: true,
    });
    assert.equal(linked.ok, true);
    if (linked.ok) {
      assert.equal(linked.account.id, gamedevBefore.accountId);
      assert.equal(linked.account.role, 'admin');
    }

    const gamedevAfter = store
      .getCredentialRecords()
      .find((c) => c.accountId === gamedevBefore.accountId);
    assert.equal(gamedevAfter?.passwordHash, originalHash);
    assert.equal(gamedevAfter?.supabaseAuthUid, 'supabase-uid-gamedev-123');

    // Original scrypt login still works after linking Supabase UID
    const scryptLogin = store.loginAccount({ identifier: 'GameDev', password: '123456' });
    assert.equal(scryptLogin.ok, true);

    // 2. New Supabase OAuth identity gets a canonical sb_ account and unique username
    const firstNew = store.loginOrCreateSupabaseAccount({
      uid: '00000000-1111-2222-3333-444444444444',
      email: 'newexplorer@example.org',
      displayName: 'GameDev',
      emailVerified: true,
    });
    assert.equal(firstNew.ok, true);
    if (firstNew.ok) {
      assert.ok(firstNew.account.id.startsWith('sb_'));
      assert.notEqual(firstNew.account.name.toLowerCase(), 'gamedev');
      assert.equal(firstNew.account.role, 'player');
    }

    // Repeat login with same Supabase UID reuses the exact same account
    const repeatNew = store.loginOrCreateSupabaseAccount({
      uid: '00000000-1111-2222-3333-444444444444',
      email: 'newexplorer@example.org',
      displayName: 'GameDev',
      emailVerified: true,
    });
    assert.equal(repeatNew.ok, true);
    if (firstNew.ok && repeatNew.ok) {
      assert.equal(repeatNew.account.id, firstNew.account.id);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Official vs Private server endpoints, stats storageMode, and Supabase OAuth scoping', async () => {
  const dir = makeTempDir('pxr-sb-srv-');
  const ctx = await createPixaByteServer({ disableVite: true, rootDataDir: dir });

  await new Promise<void>((resolve) => {
    ctx.server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = ctx.server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. /api/health reports DB & Supabase Auth status cleanly
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as {
      ok: boolean;
      db: { configured: boolean; healthy: boolean; lastError: string | null };
      supabaseAuthConfigured: boolean;
    };
    assert.equal(health.ok, true);
    assert.equal(health.db.configured, false);
    assert.equal(health.supabaseAuthConfigured, false);

    // 2. Official login + admin stats show Local Vault Fallback when Postgres env is unset
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'GameDev', password: '123456' }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = (await loginRes.json()) as { ok: boolean; token: string };
    assert.equal(loginData.ok, true);

    const officialStatsRes = await fetch(`${baseUrl}/api/server/stats`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(officialStatsRes.status, 200);
    const officialStats = (await officialStatsRes.json()) as {
      ok: boolean;
      stats: { storageMode: string };
    };
    assert.equal(officialStats.stats.storageMode, 'Local Vault Fallback (Official)');

    // 3. Official /api/auth/supabase returns 503 when Supabase Admin env is unset
    const sbOfficialRes = await fetch(`${baseUrl}/api/auth/supabase`, {
      method: 'POST',
      headers: { Authorization: 'Bearer dummy-token' },
    });
    assert.equal(sbOfficialRes.status, 503);

    // 4. Create a Private Hosted Server and confirm it remains isolated from Supabase OAuth
    const createPrivateRes = await fetch(`${baseUrl}/api/servers/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serverName: 'Local Private Test',
        accessMode: 'invite',
        maxPlayers: 10,
        ownerUsername: 'LocalHostOwner',
        ownerPassword: 'password123',
      }),
    });
    assert.equal(createPrivateRes.status, 200);
    const createdPrivate = (await createPrivateRes.json()) as {
      ok: boolean;
      token: string;
      serverInfo: { serverId: string };
    };
    assert.equal(createdPrivate.ok, true);

    const sbPrivateRes = await fetch(`${baseUrl}/api/auth/supabase`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer dummy-token',
        'x-server-id': createdPrivate.serverInfo.serverId,
      },
    });
    assert.equal(sbPrivateRes.status, 400);

    const privateStatsRes = await fetch(`${baseUrl}/api/server/stats`, {
      headers: {
        Authorization: `Bearer ${createdPrivate.token}`,
        'x-server-id': createdPrivate.serverInfo.serverId,
      },
    });
    assert.equal(privateStatsRes.status, 200);
    const privateStats = (await privateStatsRes.json()) as {
      ok: boolean;
      stats: { storageMode: string };
    };
    assert.equal(
      privateStats.stats.storageMode,
      `Isolated Instance (${createdPrivate.serverInfo.serverId})`
    );
  } finally {
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Browser Supabase client exposes zero secret keys and legacy Firebase files are removed', () => {
  const browserClientCode = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/supabaseClient.ts'),
    'utf8'
  );
  for (const forbidden of [
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_SECRET_KEY',
    'DATABASE_URL',
    'SUPABASE_DB_URL',
    'POSTGRES_URL',
  ]) {
    assert.equal(browserClientCode.includes(forbidden), false, `Found forbidden secret ref: ${forbidden}`);
  }

  for (const removedFile of [
    'src/lib/firebase.ts',
    'src/lib/firebase-admin.ts',
    'src/lib/firebaseSync.ts',
    'src/lib/announcementFirestoreSync.ts',
    'firebase-applet-config.json',
    'firebase-blueprint.json',
    'firestore.rules',
  ]) {
    assert.equal(
      fs.existsSync(path.resolve(process.cwd(), removedFile)),
      false,
      `Legacy file still exists: ${removedFile}`
    );
  }
});

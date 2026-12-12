import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createPixaByteServer } from '../server.ts';
import { AuthoritativeWorldStore } from '../server/worldStore.ts';
import {
  extractPostgresPasswordCandidates,
  formatDatabaseError,
  isSupabasePostgresConfigured,
  isValidPostgresConnectionString,
  normalizePostgresConnectionString,
} from '../src/db/index.ts';
import { normalizeServerUrl } from '../src/lib/connectionMode.ts';
import { isSupabaseAdminConfigured } from '../src/lib/supabaseAdmin.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Supabase Postgres connection validation, password normalization, and secret redaction', () => {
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

  // Passwords containing unencoded '/', '?', '#', ':', '[', ']', '@' must be safely percent-encoded
  // so postgres.js does not truncate the authority before '@host'.
  const rawUri =
    '"postgresql://postgres.projref:[Jk.SPyk/5r?Zf#M:G@1]@aws-0-eu-west-2.pooler.supabase.com:6543/postgres?sslmode=require"';
  const normalized = normalizePostgresConnectionString(rawUri);
  const parsed = new URL(normalized);
  assert.equal(parsed.hostname, 'aws-0-eu-west-2.pooler.supabase.com');
  assert.equal(parsed.port, '6543');
  assert.equal(parsed.pathname, '/postgres');
  assert.equal(parsed.username, 'postgres.projref');
  assert.equal(decodeURIComponent(parsed.password), '[Jk.SPyk/5r?Zf#M:G@1]');
  assert.equal(parsed.searchParams.get('sslmode'), 'require');

  const candidates = extractPostgresPasswordCandidates(rawUri);
  assert.deepEqual(candidates, ['[Jk.SPyk/5r?Zf#M:G@1]', 'Jk.SPyk/5r?Zf#M:G@1']);

  // Already-encoded URIs remain unchanged
  const alreadyEncoded =
    'postgresql://postgres.projref:abc%2Fdef@aws-0-eu-west-2.pooler.supabase.com:6543/postgres';
  assert.equal(normalizePostgresConnectionString(alreadyEncoded), alreadyEncoded);
  assert.deepEqual(extractPostgresPasswordCandidates(alreadyEncoded), ['abc%2Fdef', 'abc/def']);

  // formatDatabaseError unwraps nested Drizzle causes and redacts credentials
  const simulatedErr = Object.assign(new Error('Failed query: insert into "accounts"'), {
    cause: Object.assign(
      new Error('getaddrinfo ENOTFOUND postgres.projref:supersecretpass'),
      { code: 'ENOTFOUND' }
    ),
  });
  const formatted = formatDatabaseError(simulatedErr);
  assert.equal(formatted.includes('supersecretpass'), false);
  assert.equal(formatted.includes('[ENOTFOUND]'), true);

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

    // 3. Official /api/auth/supabase and /api/auth/supabase/start return 503 when Supabase Admin env is unset
    const sbOfficialRes = await fetch(`${baseUrl}/api/auth/supabase`, {
      method: 'POST',
      headers: { Authorization: 'Bearer dummy-token' },
    });
    assert.equal(sbOfficialRes.status, 503);

    const sbStartUnconfiguredRes = await fetch(`${baseUrl}/api/auth/supabase/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'google' }),
    });
    assert.equal(sbStartUnconfiguredRes.status, 503);

    // 3b. With Supabase env configured temporarily, start/callback/claim enforce PKCE, pollSecret, and safe HTML
    const prevUrl = process.env.SUPABASE_URL;
    const prevSecret = process.env.SUPABASE_SECRET_KEY;
    const prevAppUrl = process.env.APP_URL;
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_unit_test_only';
    process.env.APP_URL = 'https://app.example.run.app';
    try {
      const startRes = await fetch(`${baseUrl}/api/auth/supabase/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'google' }),
      });
      assert.equal(startRes.status, 200);
      const started = (await startRes.json()) as {
        ok: boolean;
        attemptId: string;
        pollSecret: string;
        authorizeUrl: string;
        callbackUrl: string;
      };
      assert.equal(started.ok, true);
      assert.ok(started.attemptId.length >= 32);
      assert.ok(started.pollSecret.length >= 32);
      assert.equal(started.callbackUrl, 'https://app.example.run.app/auth/supabase-callback');
      const authParsed = new URL(started.authorizeUrl);
      assert.equal(authParsed.origin, 'https://example.supabase.co');
      assert.equal(authParsed.pathname, '/auth/v1/authorize');
      assert.equal(authParsed.searchParams.get('provider'), 'google');
      assert.equal(authParsed.searchParams.get('code_challenge_method'), 's256');
      assert.ok(authParsed.searchParams.get('code_challenge'));
      assert.equal(
        authParsed.searchParams.get('redirect_to'),
        `https://app.example.run.app/auth/supabase-callback?attempt=${started.attemptId}`
      );

      // Wrong pollSecret is rejected (403)
      const badClaim = await fetch(`${baseUrl}/api/auth/supabase/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: started.attemptId, pollSecret: 'wrong-secret' }),
      });
      assert.equal(badClaim.status, 403);

      // Valid pollSecret returns pending before callback
      const pendingClaim = await fetch(`${baseUrl}/api/auth/supabase/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: started.attemptId, pollSecret: started.pollSecret }),
      });
      assert.equal(pendingClaim.status, 200);
      const pendingData = (await pendingClaim.json()) as { ok: boolean; status: string };
      assert.equal(pendingData.ok, true);
      assert.equal(pendingData.status, 'pending');

      // Error callback marks attempt as error and returns safe HTML without secrets
      const cbRes = await fetch(
        `${baseUrl}/auth/supabase-callback?attempt=${encodeURIComponent(started.attemptId)}&error=access_denied&error_description=Cancelled`
      );
      assert.equal(cbRes.status, 200);
      const cbHtml = await cbRes.text();
      assert.ok(cbHtml.includes('PIXABYTE_SUPABASE_OAUTH_DONE'));
      assert.equal(cbHtml.includes(started.pollSecret), false);
      assert.equal(cbHtml.includes('sb_secret_unit_test_only'), false);

      // Claiming after error returns error once and deletes the single-use attempt
      const errClaim = await fetch(`${baseUrl}/api/auth/supabase/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: started.attemptId, pollSecret: started.pollSecret }),
      });
      assert.equal(errClaim.status, 200);
      const errData = (await errClaim.json()) as { ok: boolean; status: string; message: string };
      assert.equal(errData.ok, false);
      assert.equal(errData.status, 'error');
      assert.equal(errData.message, 'Cancelled');

      // Second claim is rejected as expired (single-use)
      const secondClaim = await fetch(`${baseUrl}/api/auth/supabase/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: started.attemptId, pollSecret: started.pollSecret }),
      });
      assert.equal(secondClaim.status, 404);
    } finally {
      if (prevUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = prevUrl;
      if (prevSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
      else process.env.SUPABASE_SECRET_KEY = prevSecret;
      if (prevAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = prevAppUrl;
    }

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

    const sbPrivateStartRes = await fetch(`${baseUrl}/api/auth/supabase/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-server-id': createdPrivate.serverInfo.serverId,
      },
      body: JSON.stringify({ provider: 'google' }),
    });
    assert.equal(sbPrivateStartRes.status, 400);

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

test('APK WebView CORS allowlist, OAuth callback host precedence, and safe URL normalization', async () => {
  // 1. Safe URL normalization (blocks dangerous schemes, defaults remote domains to HTTPS, LAN/localhost to HTTP)
  assert.equal(normalizeServerUrl('javascript:alert(1)'), '');
  assert.equal(normalizeServerUrl('data:text/html,<h1>x</h1>'), '');
  assert.equal(normalizeServerUrl('file:///android_asset/index.html'), '');
  assert.equal(normalizeServerUrl('pixabyte.example.run.app/some/path'), 'https://pixabyte.example.run.app');
  assert.equal(normalizeServerUrl('https://pixabyte.example.run.app///'), 'https://pixabyte.example.run.app');
  assert.equal(normalizeServerUrl('localhost:3000'), 'http://localhost:3000');
  assert.equal(normalizeServerUrl('192.168.1.42:3000'), 'http://192.168.1.42:3000');

  // 2. Express server CORS allowlist & OAuth callback host isolation
  const dir = makeTempDir('pxr-apk-cors-');
  const ctx = await createPixaByteServer({ disableVite: true, rootDataDir: dir });
  await new Promise<void>((resolve) => {
    ctx.server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = ctx.server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const prevUrl = process.env.SUPABASE_URL;
  const prevSecret = process.env.SUPABASE_SECRET_KEY;
  const prevAppUrl = process.env.APP_URL;
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_unit_test_only';
  delete process.env.APP_URL;

  try {
    // Android WebViewAssetLoader / APK Mint preflight succeeds with exact reflected origin (no wildcard)
    const preflightRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://appassets.androidplatform.net' },
    });
    assert.equal(preflightRes.status, 204);
    assert.equal(
      preflightRes.headers.get('access-control-allow-origin'),
      'https://appassets.androidplatform.net'
    );
    assert.equal(preflightRes.headers.get('access-control-allow-credentials'), null);
    assert.ok(
      (preflightRes.headers.get('access-control-allow-headers') || '').includes('Authorization')
    );

    // Capacitor & opaque null origins are permitted without wildcard or credentials
    const capRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'capacitor://localhost' },
    });
    assert.equal(capRes.status, 200);
    assert.equal(capRes.headers.get('access-control-allow-origin'), 'capacitor://localhost');

    const nullOriginRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'null' },
    });
    assert.equal(nullOriginRes.status, 200);
    assert.equal(nullOriginRes.headers.get('access-control-allow-origin'), 'null');

    // Untrusted external web origin is NOT reflected
    const untrustedRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://untrusted.example.com' },
    });
    assert.equal(untrustedRes.status, 200);
    assert.equal(untrustedRes.headers.get('access-control-allow-origin'), null);

    // OAuth callback URL must point to backend server host, NEVER the APK WebView Origin
    const oauthStartRes = await fetch(`${baseUrl}/api/auth/supabase/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://appassets.androidplatform.net',
      },
      body: JSON.stringify({ provider: 'google' }),
    });
    assert.equal(oauthStartRes.status, 200);
    const oauthStart = (await oauthStartRes.json()) as {
      ok: boolean;
      callbackUrl: string;
    };
    assert.equal(oauthStart.ok, true);
    assert.equal(oauthStart.callbackUrl, `http://127.0.0.1:${port}/auth/supabase-callback`);
  } finally {
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
    if (prevSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = prevSecret;
    if (prevAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prevAppUrl;
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

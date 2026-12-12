import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

if (typeof window !== 'undefined') {
  throw new Error('supabaseAdmin must never be imported in browser code.');
}

let cachedAdminClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export interface SupabaseAdminConfig {
  url: string;
  secretKey: string;
  apiKey: string;
}

export function getSupabaseAdminConfig(): SupabaseAdminConfig | null {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const secretKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();
  const apiKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    secretKey
  ).trim();

  if (!url || !secretKey) return null;
  if (!/^https?:\/\/.+/i.test(url)) return null;
  return { url, secretKey, apiKey };
}

export function isSupabaseAdminConfigured(): boolean {
  return getSupabaseAdminConfig() !== null;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return null;
  const configKey = `${cfg.url}::${cfg.secretKey.length}`;
  if (!cachedAdminClient || cachedConfigKey !== configKey) {
    cachedAdminClient = createClient(cfg.url, cfg.secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedConfigKey = configKey;
  }
  return cachedAdminClient;
}

export interface VerifiedSupabaseIdentity {
  uid: string;
  email: string;
  displayName?: string;
  emailVerified: boolean;
  provider?: string;
}

function normalizeSupabaseUser(rawUser: Partial<User> | Record<string, unknown> | null | undefined): VerifiedSupabaseIdentity | null {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const user = rawUser as Partial<User> & {
    user_metadata?: Record<string, unknown>;
    app_metadata?: Record<string, unknown>;
  };
  const uid = typeof user.id === 'string' ? user.id.trim() : '';
  if (!uid) return null;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const appMeta = (user.app_metadata ?? {}) as Record<string, unknown>;
  const rawName =
    typeof meta.full_name === 'string'
      ? meta.full_name
      : typeof meta.name === 'string'
        ? meta.name
        : typeof meta.preferred_username === 'string'
          ? meta.preferred_username
          : undefined;
  const emailVerified = Boolean(
    user.email_confirmed_at || user.confirmed_at || meta.email_verified === true
  );
  return {
    uid,
    email: typeof user.email === 'string' ? user.email.trim().toLowerCase() : '',
    displayName: rawName?.trim() || undefined,
    emailVerified,
    provider: typeof appMeta.provider === 'string' ? appMeta.provider : undefined,
  };
}

export async function verifySupabaseAccessToken(
  accessToken: string
): Promise<VerifiedSupabaseIdentity | null> {
  const cleanToken = String(accessToken ?? '').trim();
  if (!cleanToken) return null;
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return null;

  const admin = getSupabaseAdminClient();
  if (admin) {
    try {
      const { data, error } = await admin.auth.getUser(cleanToken);
      if (!error && data?.user) {
        const parsed = normalizeSupabaseUser(data.user);
        if (parsed) return parsed;
      }
    } catch {
      // fall through to direct /auth/v1/user check
    }
  }

  try {
    const res = await fetch(`${cfg.url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: cfg.apiKey,
        Authorization: `Bearer ${cleanToken}`,
      },
    });
    if (!res.ok) return null;
    const raw = (await res.json()) as Record<string, unknown>;
    return normalizeSupabaseUser(raw);
  } catch {
    return null;
  }
}

export async function exchangeSupabasePkceCode(
  authCode: string,
  codeVerifier: string
): Promise<
  | { ok: true; identity: VerifiedSupabaseIdentity }
  | { ok: false; message: string }
> {
  const cleanCode = String(authCode ?? '').trim();
  const cleanVerifier = String(codeVerifier ?? '').trim();
  if (!cleanCode || !cleanVerifier) {
    return { ok: false, message: 'Missing OAuth authorization code or verifier.' };
  }
  const cfg = getSupabaseAdminConfig();
  if (!cfg) {
    return { ok: false, message: 'Supabase Auth is not configured on this Official Server host.' };
  }

  try {
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=pkce`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.apiKey,
      },
      body: JSON.stringify({
        auth_code: cleanCode,
        code_verifier: cleanVerifier,
      }),
    });

    const body = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      user?: Record<string, unknown>;
      error_description?: string;
      msg?: string;
      error?: string;
    };

    if (!res.ok) {
      const errMsg =
        body.error_description ||
        body.msg ||
        body.error ||
        `Supabase token exchange failed (HTTP ${res.status}).`;
      return { ok: false, message: errMsg };
    }

    const fromTokenBody = normalizeSupabaseUser(body.user);
    if (fromTokenBody) {
      return { ok: true, identity: fromTokenBody };
    }

    if (typeof body.access_token === 'string' && body.access_token.trim()) {
      const verified = await verifySupabaseAccessToken(body.access_token);
      if (verified) {
        return { ok: true, identity: verified };
      }
    }

    return { ok: false, message: 'Supabase OAuth did not return a verified user profile.' };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Supabase OAuth exchange error: ${err.message}`
          : 'Could not reach Supabase Auth token endpoint.',
    };
  }
}
